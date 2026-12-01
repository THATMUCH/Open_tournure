import { NextResponse } from "next/server";
import { aiFor } from "@/lib/ai";
import { aiError, api, fail } from "@/lib/api";
import { rewritePrompt } from "@/lib/prompts";
import { rewriteBody } from "@/lib/schemas";
import type { BrandProfile } from "@/lib/types";

export const maxDuration = 60;

/** Réécrit un passage dans la voix de la marque. Ne consomme pas de crédit. */
export const POST = api({ body: rewriteBody, limit: ["reecrire", 80, 3600] }, async ({ supabase, body }) => {
  const { data: profile } = await supabase.from("brand_profiles").select("*").eq("id", body.profile_id).maybeSingle<BrandProfile>();
  if (!profile) return fail(404, "Site introuvable");
  try {
    const { system, user: prompt } = rewritePrompt(profile, body.passage, body.context ?? "");
    const ai = await aiFor(supabase);
    const text = (await ai.complete(system, prompt, 600)).trim().replace(/^«\s*|\s*»$/g, "");
    return NextResponse.json({ text });
  } catch (e) {
    return aiError(e, "articles.reecrire", "La réécriture a échoué, réessayez.");
  }
});
