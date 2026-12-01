import { NextResponse } from "next/server";
import { api, dbError, fail } from "@/lib/api";
import type { KeywordOpportunity } from "@/lib/types";

/** Ajoute le mot-clé au calendrier de stratégie du profil (sujet à valider) et marque l'opportunité comme ajoutée. */
export const POST = api({}, async ({ supabase, user, params }) => {
  const { data: o } = await supabase.from("keyword_opportunities").select("*").eq("id", params.id).maybeSingle<KeywordOpportunity>();
  if (!o) return fail(404, "Opportunité introuvable");
  const { data: topic, error } = await supabase.from("strategy_topics")
    .insert({ user_id: user.id, profile_id: o.profile_id, keyword: o.keyword, title: "", reason: o.reason, intent: o.intent, source: "ia", status: "propose" })
    .select("*").single();
  if (error) dbError(error, "opportunites.ajouter");
  await supabase.from("keyword_opportunities").update({ status: "ajoute" }).eq("id", params.id);
  return NextResponse.json({ topic });
});
