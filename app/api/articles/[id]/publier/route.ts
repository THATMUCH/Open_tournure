import { NextResponse } from "next/server";
import { api, fail } from "@/lib/api";
import { decrypt } from "@/lib/crypto";
import { slugify, toHtml } from "@/lib/export";
import { ensureTag, syncSeoPlugin, uploadMedia, upsertPost } from "@/lib/wordpress";
import { inspectSanity, reconcileConfig, upsertSanityDoc, uploadSanityAsset, type SanityConfig } from "@/lib/sanity";
import { extOf, fetchBytes, inlineImagesIn, loadImages } from "@/lib/cms-images";
import { publishBody } from "@/lib/schemas";
import type { Article } from "@/lib/types";

type Conn = { kind: "wordpress" | "sanity"; site_url: string; username: string; secret_encrypted: string; publish_mode: "draft" | "publish"; config: SanityConfig | Record<string, never> };

export const POST = api({ body: publishBody, limit: ["publier", 60, 3600] }, async ({ supabase, body, params }) => {
  const { data: a } = await supabase.from("articles").select("*").eq("id", params.id).maybeSingle<Article>();
  if (!a) return fail(404, "Article introuvable");
  const { data: conns } = await supabase.from("cms_connections").select("kind,site_url,username,secret_encrypted,publish_mode,config")
    .eq("profile_id", a.profile_id).returns<Conn[]>();
  const conn = conns?.find((c) => c.kind === "wordpress") ?? conns?.[0];
  if (!conn) return fail(409, "Aucun site connecté à ce site. Ajoutez-le dans Connexions.");

  const status = body.status;
  // Date de mise en ligne prévue (9 h, heure de Paris environ) : brouillon daté, ou planification automatique
  const dateGmt = body.date ? `${body.date}T07:00:00` : undefined;
  const future = !!dateGmt && new Date(`${dateGmt}Z`).getTime() > Date.now();
  const schedule = !!body.schedule && future;
  if (conn.kind === "sanity") {
    try {
      const sc: Parameters<typeof upsertSanityDoc>[0] = { ...(conn.config as SanityConfig), token: decrypt(conn.secret_encrypted), siteUrl: conn.site_url };
      const warnings: string[] = [];
      // On relit un article existant : les noms de champs et les champs multilingues sont accordés à la réalité
      try {
        const detected = await inspectSanity(sc);
        if (detected.fields.length) {
          const { config, changed } = reconcileConfig(sc, detected);
          Object.assign(sc, { fields: config.fields, kinds: config.kinds, language: config.language, dateKind: config.dateKind, mapped: true });
          if (changed) await supabase.from("cms_connections").update({ config: { ...(conn.config as SanityConfig), fields: config.fields, kinds: config.kinds, language: config.language, dateKind: config.dateKind, mapped: true } }).eq("profile_id", a.profile_id).eq("kind", "sanity");
        } else {
          warnings.push(`Champs non vérifiés : aucun article existant de type « ${sc.docType} » à lire`);
        }
      } catch (e) { warnings.push(`Champs non vérifiés : ${e instanceof Error ? e.message : "lecture impossible"}`); }
      const multilingual = Object.keys(sc.kinds ?? {});
      const info = multilingual.length ? `Champs multilingues écrits en « ${sc.language || "fr"} » : ${multilingual.join(", ")}.` : "Aucun champ multilingue : textes envoyés tels quels.";
      // Valeurs choisies pour les champs à renseigner (seuls ceux prévus dans la connexion sont acceptés)
      const sanityExtra: Record<string, unknown> = {};
      for (const [name, pick] of Object.entries(body.sanity ?? {})) {
        if (!sc.extras?.includes(name) || !pick.value) continue;
        sanityExtra[name] = pick.type === "reference" ? { _type: "reference", _ref: pick.value } : pick.value;
      }
      const images = await loadImages(supabase, a.id);
      const slug = slugify(a.title);
      // Envoie une image vers Sanity une seule fois, puis réutilise son asset
      const assetFor = async (img: (typeof images)[number], n: number) => {
        if (img.sanity_asset_id) return img.sanity_asset_id;
        const file = await fetchBytes(img.url);
        const assetId = await uploadSanityAsset(sc, { ...file, filename: `${slug}-${n}.${extOf(img.path)}` });
        await supabase.from("article_images").update({ sanity_asset_id: assetId }).eq("id", img.id);
        return assetId;
      };
      let cover: { assetId: string; alt: string } | undefined;
      const coverImg = images.find((i) => i.kind === "cover" && i.selected);
      if (coverImg && sc.fields.cover) {
        try { cover = { assetId: await assetFor(coverImg, 0), alt: coverImg.alt }; } catch (e) { warnings.push(`Image à la une : ${e instanceof Error ? e.message : "envoi impossible"}`); }
      } else if (coverImg) warnings.push("Image à la une non envoyée : indiquez le nom du champ image dans la connexion Sanity.");
      const inlineAssets: Record<string, string> = {};
      let n = 1;
      for (const img of inlineImagesIn(a.content_md, images)) {
        try { inlineAssets[img.url] = await assetFor(img, n++); } catch (e) { warnings.push(`Image du texte : ${e instanceof Error ? e.message : "envoi impossible"}`); }
      }
      const doc = await upsertSanityDoc(
        sc,
        { articleId: a.id, title: a.title, slug, markdown: a.content_md, cover, inlineAssets, date: body.date, extra: sanityExtra, excerpt: a.meta_description ?? "",
          metaTitle: a.meta_title ?? "", metaDescription: a.meta_description ?? "", status: status ?? conn.publish_mode },
      );
      await supabase.from("articles").update({ published_url: doc.link, status: doc.status === "publish" ? "publie" : "brouillon_cms" }).eq("id", a.id);
      return NextResponse.json({ ok: true, link: doc.link, status: doc.status === "publish" ? "publish" : "draft", warnings, info });
    } catch (e) {
      return fail(502, e instanceof Error ? e.message : "Publication impossible");
    }
  }
  try {
    const creds = { siteUrl: conn.site_url, username: conn.username, appPassword: decrypt(conn.secret_encrypted) };
    const ids = (v?: number[]) => v ?? [];
    const newTags = (body.new_tags ?? []).filter((t) => t.trim()).map((t) => t.trim().slice(0, 60));
    const tags = [...ids(body.tags), ...(await Promise.all(newTags.map((t) => ensureTag(creds, t))))];
    const warnings: string[] = [];
    const images = await loadImages(supabase, a.id);
    const slug = slugify(a.title);
    // Envoie une image dans la médiathèque une seule fois, puis réutilise son identifiant
    const mediaFor = async (img: (typeof images)[number], n: number) => {
      if (img.wp_media_id && img.wp_media_url) return { id: img.wp_media_id, url: img.wp_media_url };
      const file = await fetchBytes(img.url);
      const media = await uploadMedia(creds, { ...file, filename: `${slug}-${n}.${extOf(img.path)}`, alt: img.alt });
      await supabase.from("article_images").update({ wp_media_id: media.id, wp_media_url: media.url }).eq("id", img.id);
      return media;
    };
    let featuredMedia: number | undefined;
    const coverImg = images.find((i) => i.kind === "cover" && i.selected);
    if (coverImg) {
      try { featuredMedia = (await mediaFor(coverImg, 0)).id; } catch (e) { warnings.push(`Image à la une : ${e instanceof Error ? e.message : "envoi impossible"}`); }
    }
    let markdown = a.content_md;
    let n = 1;
    for (const img of inlineImagesIn(a.content_md, images)) {
      try { markdown = markdown.split(img.url).join((await mediaFor(img, n++)).url); } catch (e) { warnings.push(`Image du texte : ${e instanceof Error ? e.message : "envoi impossible"}`); }
    }
    const post = await upsertPost(creds, {
      id: a.wp_post_id, title: a.title, html: toHtml(markdown), featuredMedia, excerpt: a.meta_description ?? "", slug: slugify(a.title),
      status: schedule ? "future" : status ?? conn.publish_mode, dateGmt: future ? dateGmt : undefined,
      categories: ids(body.categories), tags: [...new Set(tags)],
    });
    await supabase.from("articles").update({
      wp_post_id: post.id, published_url: post.link, status: post.status === "publish" ? "publie" : post.status === "future" ? "planifie" : "brouillon_cms",
    }).eq("id", a.id);
    try {
      const plugin = await syncSeoPlugin(creds, post.id, { keyword: a.keyword, title: a.meta_title ?? a.title, description: a.meta_description ?? "" });
      if (plugin) warnings.push(`SEO meta sent to ${plugin}`);
    } catch (e) { warnings.push(e instanceof Error ? e.message : "SEO plugin meta skipped"); }
    return NextResponse.json({ ok: true, link: post.link, status: post.status, warnings });
  } catch (e) {
    return fail(502, e instanceof Error ? e.message : "Publication impossible");
  }
});
