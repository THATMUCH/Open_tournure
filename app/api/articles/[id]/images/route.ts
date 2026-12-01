import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { aiError, api, dbError, fail } from "@/lib/api";
import { aiFor } from "@/lib/ai";
import { generateImage, imagePrompt } from "@/lib/images";
import { consumeQuota, quotaLeft, quotaMessage } from "@/lib/credits";
import { INLINE_IMAGES_LOCKED, canUseInlineImages } from "@/lib/plans";
import { imageBody } from "@/lib/schemas";
import type { Article, BrandProfile } from "@/lib/types";

export const maxDuration = 120;

/** Génère une image à la une (la sélectionne) ou une image pour une section du texte. Chaque génération utilise 1 image du quota. */
export const POST = api({ body: imageBody, limit: ["image", 60, 3600] }, async ({ supabase, body, params }) => {
  const kind = body.kind === "inline" ? "inline" : "cover";
  if (kind === "inline") {
    const { data: acc } = await supabase.from("accounts").select("plan").maybeSingle<{ plan: string }>();
    if (!canUseInlineImages(acc?.plan)) return fail(403, INLINE_IMAGES_LOCKED);
  }
  const { data: article } = await supabase.from("articles").select("*").eq("id", params.id).maybeSingle<Article>();
  if (!article) return fail(404, "Article introuvable");
  if (!article.content_md.trim()) return fail(400, "Rédigez d'abord l'article : l'image s'appuie sur son contenu.");
  const { data: profile } = await supabase.from("brand_profiles").select("*").eq("id", article.profile_id).maybeSingle<BrandProfile>();
  if (!profile) return fail(404, "Site introuvable");

  let section: { heading: string; text: string } | undefined;
  if (kind === "inline") {
    const lines = article.content_md.split("\n");
    const at = lines.findIndex((l) => /^#{2,3}\s+/.test(l) && l.replace(/^#{2,3}\s+/, "").trim() === body.section?.trim());
    if (at < 0) return fail(400, "Section introuvable dans l'article.");
    const end = lines.findIndex((l, i) => i > at && /^#{1,3}\s+/.test(l));
    section = { heading: body.section!.trim(), text: lines.slice(at + 1, end < 0 ? undefined : end).join("\n").trim().slice(0, 900) };
  }

  // Quota vérifié avant, consommé après l'image enregistrée : un échec de génération ne coûte rien
  const { state, error: creditError } = await quotaLeft(supabase, "image");
  if (creditError || !state) return dbError(creditError ?? { message: "quota illisible" }, "images.quota");
  if (state.left <= 0) return fail(402, quotaMessage("image", state.reason));

  try {
    const ai = await aiFor(supabase);
    const { prompt, alt } = await imagePrompt(ai, profile, article, body.instruction, section);
    const img = await generateImage(prompt, profile.image_style?.aspect ?? "16:9");
    const path = `${article.user_id}/${article.id}/${randomUUID()}.${img.ext}`;
    const up = await supabase.storage.from("article-images").upload(path, img.buffer, { contentType: img.mime, cacheControl: "31536000" });
    if (up.error) throw new Error(`Enregistrement de l'image impossible : ${up.error.message}`);

    if (kind === "cover") await supabase.from("article_images").update({ selected: false }).eq("article_id", article.id).eq("kind", "cover");
    const { data: row, error } = await supabase.from("article_images")
      .insert({ article_id: article.id, kind, path, prompt, alt, selected: kind === "cover" })
      .select("*").single();
    if (error || !row) {
      await supabase.storage.from("article-images").remove([path]);
      throw new Error(error?.message ?? "Enregistrement impossible");
    }
    const url = supabase.storage.from("article-images").getPublicUrl(path).data.publicUrl;
    const { state: after } = await consumeQuota(supabase, "image");
    const left = Math.max(0, after?.left ?? state.left - 1);
    return NextResponse.json({ image: { ...row, url }, imagesLeft: left, markdown: `![${alt.replace(/[\[\]]/g, "")}](${url})` });
  } catch (e) {
    return aiError(e, "images.generate", "La création de l’image a échoué, réessayez. Votre quota n’a pas été entamé.");
  }
});
