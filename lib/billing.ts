import { PLANS, type PlanId } from "./plans";
import type { Account } from "./types";

type Status = NonNullable<Account["subscription_status"]>;

/** Statut d'abonnement Stripe → statut du compte. `incomplete` : le premier paiement n'a pas abouti, on ne change rien. */
export function accountStatus(stripeStatus: string): Status | null {
  switch (stripeStatus) {
    case "active":
    case "trialing":
      return "active";
    case "past_due":
      return "past_due";
    case "canceled":
    case "unpaid":
    case "incomplete_expired":
      return "canceled";
    default:
      return null;
  }
}

export type SubscriptionSnapshot = {
  id: string;
  customerId: string;
  status: string;
  priceId: string | null;
  plan: PlanId | null;
  currentPeriodEnd: number | null;
  /** Fin prévue de l'abonnement résilié en fin de période (secondes Unix), sinon null. */
  cancelAt: number | null;
};

/** État du compte avant la synchronisation : sert à savoir s'il faut remettre les compteurs à zéro. */
export type PreviousAccount = { plan: Account["plan"]; status?: Account["subscription_status"]; currentPeriodEnd?: string | null };

const iso = (seconds: number | null) => (seconds ? new Date(seconds * 1000).toISOString() : null);
const DAY = 86_400_000;

/**
 * Modifications à écrire dans `accounts` pour un abonnement donné.
 * - Abonnement terminé : accès fermé (statut `canceled`, quotas à zéro), plus de lien vers l'abonnement.
 * - Compteurs remis à zéro à chaque nouveau cycle : premier abonnement, sortie de l'essai, reprise après résiliation
 *   ou renouvellement (la fin de période avance). Un simple changement de forfait en cours de cycle les garde.
 */
export function accountPatch(sub: SubscriptionSnapshot, prev: PreviousAccount | null, now = new Date()) {
  const status = accountStatus(sub.status);
  if (!status) return null;

  if (status === "canceled") {
    return {
      subscription_status: "canceled",
      stripe_customer_id: sub.customerId,
      stripe_subscription_id: null,
      current_period_end: iso(sub.currentPeriodEnd),
      cancel_at: null,
      monthly_credits: 0,
      monthly_images: 0,
      monthly_analyses: 0,
    } satisfies Record<string, unknown>;
  }

  const patch: Record<string, unknown> = {
    subscription_status: status,
    stripe_customer_id: sub.customerId,
    stripe_subscription_id: sub.id,
    current_period_end: iso(sub.currentPeriodEnd),
    cancel_at: iso(sub.cancelAt),
  };
  if (sub.plan) {
    const p = PLANS[sub.plan];
    patch.plan = sub.plan;
    patch.monthly_credits = p.articles;
    patch.monthly_images = p.images;
    patch.monthly_analyses = p.analyses;
  }

  const before = prev?.currentPeriodEnd ? Date.parse(prev.currentPeriodEnd) : null;
  const renewed = before !== null && sub.currentPeriodEnd !== null && sub.currentPeriodEnd * 1000 - before > DAY;
  const newCycle = !prev || prev.plan === "essai" || prev.status === "canceled" || prev.status === "none" || before === null || renewed;
  if (newCycle) {
    patch.credits_used = 0;
    patch.images_used = 0;
    patch.analyses_used = 0;
    patch.period_start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString().slice(0, 10);
  }
  return patch;
}
