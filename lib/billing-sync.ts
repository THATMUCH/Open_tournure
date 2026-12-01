import type Stripe from "stripe";
import { accountPatch, type SubscriptionSnapshot } from "./billing";
import { createAdminClient } from "./supabase/admin";
import { planForPrice, stripe } from "./stripe";
import type { Account } from "./types";

export function snapshot(sub: Stripe.Subscription): SubscriptionSnapshot {
  const item = sub.items.data[0];
  const priceId = item?.price?.id ?? null;
  const periodEnd = item?.current_period_end ?? null;
  return {
    id: sub.id,
    customerId: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
    status: sub.status,
    priceId,
    plan: planForPrice(priceId),
    // Depuis les versions récentes de l'API, la fin de période est portée par la ligne d'abonnement
    currentPeriodEnd: periodEnd,
    cancelAt: sub.cancel_at ?? (sub.cancel_at_period_end ? periodEnd : null),
  };
}

/** Recopie l'état d'un abonnement Stripe dans `accounts`. Idempotent : rejouer un événement donne le même résultat. */
export async function syncSubscription(sub: Stripe.Subscription, userIdHint?: string | null) {
  const snap = snapshot(sub);
  if (!snap.plan && ["active", "trialing", "past_due"].includes(snap.status)) {
    throw new Error(`Prix inconnu (${snap.priceId}) pour l'abonnement ${sub.id}`);
  }
  const admin = createAdminClient();
  const userId = userIdHint ?? sub.metadata?.user_id ?? null;
  let q = admin.from("accounts").select("user_id,plan,subscription_status,current_period_end,stripe_subscription_id");
  q = userId ? q.eq("user_id", userId) : q.eq("stripe_customer_id", snap.customerId);
  const { data: account, error } = await q.maybeSingle<{ user_id: string; plan: Account["plan"]; subscription_status: Account["subscription_status"]; current_period_end: string | null; stripe_subscription_id: string | null }>();
  if (error) throw new Error(error.message);
  if (!account) throw new Error(`Aucun compte pour l'abonnement ${sub.id}`);
  // Un ancien abonnement résilié ne doit pas écraser l'abonnement en cours (événements reçus dans le désordre)
  if (snap.status === "canceled" && account.stripe_subscription_id && account.stripe_subscription_id !== sub.id) return;
  const patch = accountPatch(snap, { plan: account.plan, status: account.subscription_status, currentPeriodEnd: account.current_period_end });
  if (!patch) return;
  const { error: upError } = await admin.from("accounts").update(patch).eq("user_id", account.user_id);
  if (upError) throw new Error(upError.message);
}

const LIVE = ["active", "trialing", "past_due"];

/** Lit l'abonnement du client directement chez Stripe et met le compte à jour (au retour de paiement, sans attendre le webhook). */
export async function syncCustomer(customerId: string, userId: string) {
  const list = await stripe().subscriptions.list({ customer: customerId, status: "all", limit: 5 });
  const sub = list.data.find((s) => LIVE.includes(s.status)) ?? list.data[0];
  if (sub) await syncSubscription(sub, userId);
}
