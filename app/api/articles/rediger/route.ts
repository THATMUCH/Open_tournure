import { anthropic, MODEL } from "@/lib/ai";
import { api, dbError, fail } from "@/lib/api";
import { consumeQuota, quotaLeft, quotaMessage } from "@/lib/credits";
import { writePrompt } from "@/lib/prompts";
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
  if (state.left <= 0) return fail(402, quotaMessage("credit", state.reason));
  const left = state.left - 1;

  const { data: article, error } = await supabase
    .from("articles")
    .insert({
      user_id: user.id, profile_id: profile.id, keyword: b.keyword, intent: b.intent, target_length: b.length,
      title: b.title, outline: b.outline, meta_title: b.meta_title ?? null, meta_description: b.meta_description ?? null,
      status: "brouillon",
    })
    .select("id")
    .single();
  if (error || !article) return dbError(error ?? { message: "article non créé" }, "rediger.insert");

  const { system, user: prompt } = writePrompt(profile, { keyword: b.keyword, intent: b.intent, length: b.length, title: b.title, outline: b.outline, priority: profile.keywords.slice(0, 6) });
  const encoder = new TextEncoder();
  let full = "";

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        const res = anthropic().messages.stream({
          model: MODEL,
          max_tokens: Math.min(32000, Math.round(b.length * 2.6) + 10000),
          system,
          messages: [{ role: "user", content: prompt }],
        });
        for await (const event of res) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            full += event.delta.text;
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        await supabase.from("articles").update({
          content_md: typographicApostrophes(full.trim()), word_count: countWords(plainText(full)), status: "brouillon",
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
      "X-Credits-Left": String(left),
    },
  });
});
