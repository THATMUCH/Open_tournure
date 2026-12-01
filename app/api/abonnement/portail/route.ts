import { NextResponse } from "next/server";
import { api, dbError, fail } from "@/lib/api";
import { siteOrigin } from "@/lib/site-origin";
import { stripe, stripeConfigured } from "@/lib/stripe";

/** Ouvre le portail Stripe : moyen de paiement, factures, résiliation. */
export const POST = api({ limit: ["abonnement", 10, 600] }, async ({ req, supabase, user }) => {
  if (!stripeConfigured()) fail(503, "Le paiement en ligne n'est pas encore activé.");
  const { data: account, error } = await supabase.from("accounts").select("user_id,stripe_customer_id").maybeSingle<{ user_id: string; stripe_customer_id: string | null }>();
  if (error) dbError(error, "abonnement.portail");
  if (!account) return fail(404, "Compte introuvable");
  if (account.user_id !== user.id) return fail(403, "Seul le propriétaire du compte peut gérer l'abonnement.");
  if (!account.stripe_customer_id) return fail(400, "Aucun abonnement en ligne sur ce compte.");
  const session = await stripe().billingPortal.sessions.create({ customer: account.stripe_customer_id, return_url: `${siteOrigin(req)}/abonnement` });
  return NextResponse.json({ url: session.url });
});
