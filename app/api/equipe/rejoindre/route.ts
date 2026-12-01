import { NextResponse } from "next/server";
import { api, fail } from "@/lib/api";
import { joinBody } from "@/lib/schemas";
import { teamErrorMessage } from "@/lib/team";

export const POST = api({ body: joinBody, limit: ["rejoindre", 20, 3600] }, async ({ supabase, body }) => {
  const { error } = await supabase.rpc("accept_team_invite", { p_token: body.token });
  // La fonction SQL renvoie des codes (INVITATION_EXPIREE…) : l'application écrit le message
  if (error) return fail(400, teamErrorMessage(error.message));
  return NextResponse.json({ ok: true });
});
