import { NextResponse } from "next/server";
import { api, dbError } from "@/lib/api";

/** Retire un membre (propriétaire) ou quitte l'équipe (le membre lui-même). */
export const DELETE = api({}, async ({ supabase, params }) => {
  const { error } = await supabase.from("team_members").delete().eq("member_id", params.id);
  if (error) dbError(error, "equipe.membres.delete");
  return NextResponse.json({ ok: true });
});
