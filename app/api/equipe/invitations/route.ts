import { NextResponse } from "next/server";
import { getLocale } from "next-intl/server";
import { intlTag } from "@/i18n/config";
import { api, fail } from "@/lib/api";
import { sendMail } from "@/lib/mailer";
import { inviteBody } from "@/lib/schemas";
import { ownDisplayName } from "@/lib/session-name";
import { siteOrigin } from "@/lib/site-origin";
import { inviteEmail } from "@/lib/team-mail";

/**
 * Invite un membre : par adresse e-mail (il rejoint l'équipe en se connectant avec cette adresse),
 * ou sans adresse, par un lien à usage unique valable 7 jours. Réservé au propriétaire de l'équipe.
 */
export const POST = api({ body: inviteBody, limit: ["invitations", 20, 3600] }, async ({ supabase, user, body, req }) => {
  if (body.email && body.email === user.email?.toLowerCase()) return fail(400, "C'est votre propre adresse.");
  const { count } = await supabase.from("team_members").select("member_id", { count: "exact", head: true }).eq("owner_id", user.id);
  const { count: pending } = await supabase.from("team_invites").select("id", { count: "exact", head: true }).is("accepted_at", null).gt("expires_at", new Date().toISOString());
  if ((count ?? 0) + (pending ?? 0) >= 5) return fail(403, "5 membres au maximum, invitations en attente comprises.");
  const { data, error } = await supabase.from("team_invites").insert({ owner_id: user.id, email: body.email ?? null }).select("id,token,email,expires_at,created_at").single();
  if (error) {
    if (error.code === "23505") return fail(409, "Cette adresse a déjà une invitation en attente.");
    return fail(403, "Seul le propriétaire de l'équipe peut inviter.");
  }
  // Invitation par adresse : l'e-mail part tout de suite ; s'il échoue, le propriétaire garde le lien à envoyer lui-même
  let email: { sent: boolean; error?: string } | null = null;
  if (body.email) {
    const { data: acc } = await supabase.from("accounts").select("user_id,display_name").eq("user_id", user.id).maybeSingle<{ user_id: string; display_name: string | null }>();
    const inviter = ownDisplayName(acc, { id: user.id, email: user.email ?? "" }) ?? user.email ?? "Un collègue";
    const link = `${siteOrigin(req)}/equipe/rejoindre?token=${data.token}`;
    const locale = await getLocale();
    const expiresOn = new Intl.DateTimeFormat(intlTag(locale), { day: "numeric", month: "long" }).format(new Date(data.expires_at));
    const sent = await sendMail({ to: body.email, ...inviteEmail({ inviter, link, expiresOn, locale }) });
    email = sent.ok ? { sent: true } : { sent: false, error: sent.error };
  }
  return NextResponse.json({ invite: data, email });
});
