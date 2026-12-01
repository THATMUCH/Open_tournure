import { NextResponse } from "next/server";
import { api, dbError, fail } from "@/lib/api";
import { accountEmailBody } from "@/lib/schemas";
import { siteOrigin } from "@/lib/site-origin";

/** Changement d'adresse : Supabase envoie un lien de confirmation, l'adresse ne change qu'une fois le lien ouvert. */
export const POST = api({ body: accountEmailBody, limit: ["compte-email", 5, 3600] }, async ({ supabase, user, body, req }) => {
  if (body.email === user.email?.toLowerCase()) return fail(400, "C'est déjà votre adresse actuelle.");
  const { error } = await supabase.auth.updateUser({ email: body.email }, { emailRedirectTo: `${siteOrigin(req)}/auth/callback?next=/compte` });
  if (error) {
    if (error.code === "email_exists") return fail(409, "Cette adresse est déjà utilisée par un autre compte.");
    if (error.code === "over_email_send_rate_limit") return fail(429, "Trop d'e-mails envoyés. Réessayez dans quelques minutes.");
    return dbError(error, "compte.email");
  }
  return NextResponse.json({ ok: true });
});
