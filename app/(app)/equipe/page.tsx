import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/session";
import { Team, type Invite, type Member } from "./team";

export const metadata = { title: "Mon équipe" };

export default async function EquipePage() {
  const supabase = await createClient();
  const [{ user, account }, { data: members, error }, { data: invites }] = await Promise.all([
    getSession(),
    supabase.from("team_members").select("member_id,owner_id,email,created_at").order("created_at").returns<(Member & { owner_id: string })[]>(),
    supabase.from("team_invites").select("id,token,email,expires_at,created_at").is("accepted_at", null).gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).returns<Invite[]>(),
  ]);
  const myMembership = (members ?? []).find((m) => m.member_id === user?.id) ?? null;
  return (
    <Team
      email={user?.email ?? ""}
      userId={user?.id ?? ""}
      members={(members ?? []).filter((m) => m.member_id !== user?.id || !!myMembership)}
      invites={invites ?? []}
      isMember={!!myMembership}
      ownerName={myMembership && account && account.user_id !== user?.id ? account.display_name : null}
      missingTables={!!error}
      siteUrl={process.env.NEXT_PUBLIC_SITE_URL ?? ""}
    />
  );
}
