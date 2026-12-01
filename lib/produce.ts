import type { SupabaseClient } from "@supabase/supabase-js";
import { anthropic, completeJson, MODEL } from "./ai";
import { contentLanguage } from "./content-language";
import { consumeQuota, quotaLeft, quotaMessage } from "./credits";
import { typographicApostrophes } from "./format";
import { PLAN_SCHEMA, normalizePlan, type Plan } from "./plan";
import { planPrompt, writePrompt } from "./prompts";
import { analyse, countWords, plainText } from "./seo";
import type { BrandProfile, StrategyTopic } from "./types";

export type ProduceResult =
  | { ok: true; articleId: string; creditsLeft: number }
  | { ok: false; reason: "no_credits" | "not_ready" | "failed"; message: string };

/**
 * Produit l'article d'un sujet validé : plan, rédaction, enregistrement.
 * Prend le client Supabase de l'utilisateur (les crédits dépendent de auth.uid()).
 */
export async function produceTopic(supabase: SupabaseClient, userId: string, topicId: string): Promise<ProduceResult> {
  // Réserve le sujet : un seul traitement à la fois par sujet
  const { data: topic } = await supabase.from("strategy_topics").update({ status: "en_redaction" })
    .eq("id", topicId).eq("status", "valide").select("*").maybeSingle<StrategyTopic>();
  if (!topic) return { ok: false, reason: "not_ready", message: "Ce sujet n'est pas validé ou est déjà en cours." };

  const release = (status: "valide" | "echec") => supabase.from("strategy_topics").update({ status }).eq("id", topicId);

  const { data: profile } = await supabase.from("brand_profiles").select("*").eq("id", topic.profile_id).maybeSingle<BrandProfile>();
  if (!profile) { await release("echec"); return { ok: false, reason: "failed", message: "Site introuvable." }; }

  // Quota vérifié avant, consommé après le succès : un échec ne coûte rien
  const { state, error: creditError } = await quotaLeft(supabase, "credit");
  if (creditError || !state) { await release("valide"); return { ok: false, reason: "failed", message: "Quota indisponible, réessayez." }; }
  if (state.left <= 0) { await release("valide"); return { ok: false, reason: "no_credits", message: quotaMessage("credit", state.reason) }; }

  try {
    const length = profile.default_length || 1500;
    const { system: planSystem, user: planUser } = planPrompt(profile, topic.keyword, topic.intent, length);
    const plan = normalizePlan(await completeJson<Plan>(planSystem, planUser, PLAN_SCHEMA));
    if (!plan.title?.trim() || !plan.outline.length) throw new Error("Plan vide");

    const { system, user: prompt } = writePrompt(profile, { keyword: topic.keyword, intent: topic.intent, length, title: plan.title, outline: plan.outline, priority: profile.keywords.slice(0, 6) });
    const final = await anthropic().messages.stream({
      model: MODEL,
      max_tokens: Math.min(32000, Math.round(length * 2.6) + 10000),
      system,
      messages: [{ role: "user", content: prompt }],
    }).finalMessage();
    const content = typographicApostrophes(final.content.filter((b) => b.type === "text").map((b) => ("text" in b ? b.text : "")).join("").trim());
    if (!content || final.stop_reason === "max_tokens") throw new Error("Article incomplet");

    const report = analyse({ markdown: content, keyword: topic.keyword, targetLength: length, metaTitle: plan.meta_title ?? "", metaDescription: plan.meta_description ?? "", avoided: profile.words_avoided, language: contentLanguage(profile.content_language) });
    const { data: article, error } = await supabase.from("articles").insert({
      user_id: userId, profile_id: profile.id, keyword: topic.keyword, intent: topic.intent, target_length: length,
      title: plan.title.trim(), outline: plan.outline, content_md: content, word_count: countWords(plainText(content)),
      meta_title: plan.meta_title ?? null, meta_description: plan.meta_description ?? null, seo_score: report.score, status: "brouillon",
    }).select("id").single();
    if (error || !article) throw new Error(error?.message ?? "Enregistrement impossible");

    await supabase.from("strategy_topics").update({ status: "pret", article_id: article.id }).eq("id", topicId);
    const { state: after } = await consumeQuota(supabase, "credit");
    return { ok: true, articleId: article.id, creditsLeft: Math.max(0, after?.left ?? state.left - 1) };
  } catch (e) {
    await release("echec");
    return { ok: false, reason: "failed", message: e instanceof Error ? e.message : "Production impossible" };
  }
}
