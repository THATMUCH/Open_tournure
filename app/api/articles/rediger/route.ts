import { aiFor } from "@/lib/ai";
import { api, dbError, fail } from "@/lib/api";
import { consumeQuota, hasQuota, quotaLeft, quotaMessage } from "@/lib/credits";
import { factPromptBlock, sourcesSection } from "@/lib/facts";
import { contentTypeOf, contentTypePrompt } from "@/lib/content-types";
import { geoPromptBlock } from "@/lib/geo";
import { sanitizeInternalLinks } from "@/lib/internal-links";
import { contentLanguage } from "@/lib/content-language";
import { writePrompt } from "@/lib/prompts";
import { linkTargets } from "@/lib/site-index";
import { typographicApostrophes } from "@/lib/format";
import { writeBody } from "@/lib/schemas";
import { countWords, plainText } from "@/lib/seo";
import type { BrandProfile } from "@/lib/types";

export const maxDuration = 300;

export const POST = api({ body: writeBody, limit: ["rediger", 30, 3600] }, async ({ supabase, user, body: b }) => {
  const { data: profile } = await supabase.from("brand_profiles").select("*").eq("id", b.profile_id).maybeSingle<BrandProfile>();
  if (!profile) return fail(404, "Site introuvable");

  // Un article rédigé = un article du quota. Vérifié avant, consommé après la rédaction réussie : un échec ne coûte rien.
  const { state, error: creditError } = await quotaLeft(supabase, "credit");
  if (creditError || !state) return dbError(creditError ?? { message: "quota illisible" }, "rediger.credit");
  if (!hasQuota(state)) return fail(402, quotaMessage("credit", state.reason));
  const left = state.left === null ? null : Math.max(0, state.left - 1);

  const { data: article, error } = await supabase
    .from("articles")
    .insert({
      user_id: user.id, profile_id: profile.id, keyword: b.keyword, intent: b.intent, target_length: b.length,
      title: b.title, outline: b.outline, meta_title: b.meta_title ?? null, meta_description: b.meta_description ?? null,
      status: "brouillon", content_type: contentTypeOf(b.content_type),
    })
    .select("id")
    .single();
  if (error || !article) return dbError(error ?? { message: "article non créé" }, "rediger.insert");
  const ai = await aiFor(supabase, { profileId: profile.id, articleId: article.id });

  const targets = await linkTargets(supabase, profile).catch(() => []);
  const language = contentLanguage(profile.content_language);
  const drafted = writePrompt(profile, { keyword: b.keyword, intent: b.intent, length: b.length, title: b.title, outline: b.outline, priority: profile.keywords.slice(0, 6), links: targets.slice(0, 8) });
  const factBlock = [contentTypePrompt(contentTypeOf(b.content_type), language), factPromptBlock(b.facts ?? [], language), b.geo ? geoPromptBlock(language) : ""].filter(Boolean).join("\n\n");
  const system = drafted.system;
  const prompt = factBlock ? `${drafted.user}\n\n${factBlock}` : drafted.user;
  const encoder = new TextEncoder();
  let full = "";

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        await ai.stream(system, prompt, Math.min(32000, Math.round(b.length * 2.6) + 10000), (delta) => {
          full += delta;
          controller.enqueue(encoder.encode(delta));
        });
        let saved = sanitizeInternalLinks(typographicApostrophes(full.trim()), targets.map((page) => page.url), profile.site_url).markdown;
        if (b.citation !== "inline") saved += sourcesSection((b.facts ?? []).filter((fact) => fact.status === "approved"), language);
        await supabase.from("articles").update({
          content_md: saved, word_count: countWords(plainText(saved)), status: "brouillon",
        }).eq("id", article.id);
        await consumeQuota(supabase, "credit");
        controller.close();
      } catch (e) {
        if (!full) {
          await supabase.from("articles").delete().eq("id", article.id);
        } else {
          await supabase.from("articles").update({ content_md: typographicApostrophes(full.trim()), word_count: countWords(plainText(full)) }).eq("id", article.id);
        }
        controller.error(e);
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Article-Id": article.id,
      "X-Credits-Left": left === null ? "" : String(left),
    },
  });
});
