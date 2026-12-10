import type { SupabaseClient } from "@supabase/supabase-js";
import { decrypt } from "./crypto";
import { slugify, toHtml } from "./export";
import { upsertSanityDoc, type SanityConfig } from "./sanity";
import { publisherFor, type PublisherKind } from "./publishers";
import { upsertPost } from "./wordpress";
import type { Article } from "./types";

type Conn = { kind: "wordpress" | "sanity" | PublisherKind; site_url: string; username: string; secret_encrypted: string; publish_mode: "draft" | "publish"; config: SanityConfig | Record<string, string> };

/** Pushes an article to the connected WordPress or Sanity site. */
export async function dispatchPublish(supabase: SupabaseClient, articleId: string, mode: "draft" | "publish", scheduledFor: string | null) {
  const { data: article } = await supabase.from("articles").select("*").eq("id", articleId).maybeSingle<Article>();
  if (!article) throw new Error("Article missing");
  const { data: conns } = await supabase.from("cms_connections").select("kind, site_url, username, secret_encrypted, publish_mode, config").eq("profile_id", article.profile_id).returns<Conn[]>();
  const conn = conns?.find((item) => item.kind === "wordpress") ?? conns?.[0];
  if (!conn) throw new Error("No publishing connection");
  if (conn.kind !== "wordpress" && conn.kind !== "sanity") {
    const result = await publisherFor(conn.kind).upsert({
      kind: conn.kind,
      siteUrl: conn.site_url,
      secret: decrypt(conn.secret_encrypted),
      config: conn.config as Record<string, string>,
    }, {
      title: article.title,
      html: toHtml(article.content_md),
      markdown: article.content_md,
      excerpt: article.meta_description ?? "",
      slug: slugify(article.title),
      status: mode,
      date: scheduledFor?.slice(0, 10),
      meta: { title: article.meta_title ?? "", description: article.meta_description ?? "", keyword: article.keyword },
    });
    const status = result.status === "publish" ? "publie" : "brouillon_cms";
    await supabase.from("articles").update({ published_url: result.url, status }).eq("id", article.id);
    return result.url;
  }
  const future = scheduledFor ? new Date(scheduledFor).getTime() > Date.now() : false;
  if (conn.kind === "wordpress") {
    const post = await upsertPost(
      { siteUrl: conn.site_url, username: conn.username, appPassword: decrypt(conn.secret_encrypted) },
      {
        id: article.wp_post_id,
        title: article.title,
        html: toHtml(article.content_md),
        excerpt: article.meta_description ?? "",
        slug: slugify(article.title),
        status: future ? "future" : mode,
        dateGmt: future && scheduledFor ? new Date(scheduledFor).toISOString().slice(0, 19) : undefined,
      },
    );
    const status = post.status === "publish" ? "publie" : post.status === "future" ? "planifie" : "brouillon_cms";
    await supabase.from("articles").update({ wp_post_id: post.id, published_url: post.link, status }).eq("id", article.id);
    return post.link || `WordPress ${post.status}`;
  }
  const doc = await upsertSanityDoc(
    { ...(conn.config as SanityConfig), token: decrypt(conn.secret_encrypted), siteUrl: conn.site_url },
    {
      articleId: article.id,
      title: article.title,
      slug: slugify(article.title),
      markdown: article.content_md,
      excerpt: article.meta_description ?? "",
      metaTitle: article.meta_title ?? "",
      metaDescription: article.meta_description ?? "",
      status: mode,
      date: scheduledFor?.slice(0, 10),
    },
  );
  await supabase.from("articles").update({ published_url: doc.link, status: doc.status === "publish" ? "publie" : "brouillon_cms" }).eq("id", article.id);
  return doc.link || "Sanity";
}
