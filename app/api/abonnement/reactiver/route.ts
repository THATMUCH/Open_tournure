import { NextResponse } from "next/server";
import { api, dbError, fail } from "@/lib/api";
import { syncSubscription } from "@/lib/billing-sync";
import { stripe, stripeConfigured } from "@/lib/stripe";

/** Annule la résiliation prévue (qu'elle vienne de cancel_at ou de cancel_at_period_end) : l'abonnement continue. */
export const POST = api({ limit: ["abonnement", 10, 600] }, async ({ supabase, user }) => {
  if (!stripeConfigured()) fail(503, "Le paiement en ligne n'est pas encore activé.");
  const { data: account, error } = await supabase.from("accounts").select("user_id,stripe_subscription_id").maybeSingle<{ user_id: string; stripe_subscription_id: string | null }>();
  if (error) dbError(error, "abonnement.reactiver");
  if (!account) return fail(404, "Compte introuvable");
  if (account.user_id !== user.id) return fail(403, "Seul le propriétaire du compte peut gérer l'abonnement.");
  if (!account.stripe_subscription_id) return fail(400, "Aucun abonnement en cours sur ce compte.");
  const sub = await stripe().subscriptions.update(account.stripe_subscription_id, { cancel_at_period_end: false, cancel_at: "" });
  await syncSubscription(sub, user.id);
  return NextResponse.json({ ok: true });
});
