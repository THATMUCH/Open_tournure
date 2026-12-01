import Stripe from "stripe";
import type { PlanId } from "./plans";

let client: Stripe | null = null;

/** Client Stripe, créé à la demande : l'application démarre même si les paiements ne sont pas encore configurés. */
export function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY manquante");
  return (client ??= new Stripe(key));
}

export const stripeConfigured = () =>
  !!(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ESSENTIEL && process.env.STRIPE_PRICE_COMPLET && process.env.STRIPE_WEBHOOK_SECRET && process.env.SUPABASE_SERVICE_ROLE_KEY);

/** Prix Stripe de chaque forfait (identifiants `price_…` créés dans le tableau de bord Stripe). */
export function priceIdFor(plan: PlanId): string {
  const id = plan === "image" ? process.env.STRIPE_PRICE_COMPLET : process.env.STRIPE_PRICE_ESSENTIEL;
  if (!id) throw new Error(`Prix Stripe manquant pour le forfait ${plan}`);
  return id;
}

export function planForPrice(priceId: string | null | undefined): PlanId | null {
  if (!priceId) return null;
  if (priceId === process.env.STRIPE_PRICE_COMPLET) return "image";
  if (priceId === process.env.STRIPE_PRICE_ESSENTIEL) return "essentiel";
  return null;
}
