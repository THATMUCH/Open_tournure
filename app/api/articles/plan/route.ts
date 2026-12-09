import { aiFor } from "@/lib/ai";
import { aiError, api, fail } from "@/lib/api";
import { keepAliveJson } from "@/lib/keepalive";
import { planPrompt } from "@/lib/prompts";
import { briefPromptBlock, type SerpBrief } from "@/lib/serp";
import { PLAN_SCHEMA, normalizePlan, type Plan } from "@/lib/plan";
import { planBody } from "@/lib/schemas";
import type { BrandProfile } from "@/lib/types";

export const maxDuration = 60;

export const POST = api({ body: planBody, limit: ["plan", 40, 3600] }, async ({ supabase, body }) => {
  const { data: profile } = await supabase.from("brand_profiles").select("*").eq("id", body.profile_id).maybeSingle<BrandProfile>();
  if (!profile) return fail(404, "Site introuvable");
  let briefText = body.brief?.trim() ?? "";
  if (!briefText) {
    try {
      const { data: cached } = await supabase
        .from("serp_cache")
        .select("payload")
        .eq("keyword", body.keyword)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle<{ payload: SerpBrief }>();
      briefText = briefPromptBlock(cached?.payload);
    } catch {
      briefText = "";
    }
  }
  const { system, user: prompt } = planPrompt(profile, body.keyword, body.intent, body.length, briefText);
  // Le plan peut prendre 20 à 30 secondes : réponse en flux pour ne pas être coupée par le proxy
  return keepAliveJson(async () => {
    try {
      const ai = await aiFor(supabase);
      return normalizePlan(await ai.completeJson<Plan>(system, prompt, PLAN_SCHEMA));
    } catch (e) {
      return aiError(e, "articles.plan", "Le plan n'a pas pu être proposé, réessayez.");
    }
  });
});
