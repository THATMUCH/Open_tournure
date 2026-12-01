import { NextResponse } from "next/server";
import { api, fail } from "@/lib/api";
import type { InviteState } from "@/lib/team";

/** État d'un jeton d'invitation (valide, déjà utilisé, expiré, inconnu, déjà membre) et nom de l'invitant. */
export const GET = api({ limit: ["invitation-etat", 60, 3600] }, async ({ supabase, req }) => {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  if (!/^[a-f0-9]{16,128}$/.test(token)) return fail(400, "Lien d’invitation incomplet");
  const { data } = await supabase.rpc("invite_status", { p_token: token });
  const out = (data ?? { state: "unknown" }) as { state: InviteState; owner_name?: string | null };
  return NextResponse.json(out);
});
