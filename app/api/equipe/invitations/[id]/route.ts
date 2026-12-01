import { NextResponse } from "next/server";
import { api, dbError } from "@/lib/api";

export const DELETE = api({}, async ({ supabase, params }) => {
  const { error } = await supabase.from("team_invites").delete().eq("id", params.id);
  if (error) dbError(error, "equipe.invitations.delete");
  return NextResponse.json({ ok: true });
});
