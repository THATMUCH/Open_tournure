import { NextResponse } from "next/server";
import { z } from "zod";
import { api, dbError, fail } from "@/lib/api";
import { syncSubscription } from "@/lib/billing-sync";
import { createAdminClient } from "@/lib/supabase/admin";
import { siteOrigin } from "@/lib/site-origin";
import { priceIdFor, stripe, stripeConfigured } from "@/lib/stripe";
import type { Account } from "@/lib/types";

const schema = z.object({ plan: z.enum(["essentiel", "image"]) });

/** Démarre un paiement (Stripe Checkout) ou, si l'abonnement est déjà actif, change de forfait avec prorata. */
export const POST = api({ body: schema, limit: ["abonnement", 10, 600] }, async ({ req, supabase, user, body }) => {
  if (!stripeConfigured()) fail(503, "Le paiement en ligne n'est pas encore activé. Contactez-nous pour activer votre forfait.");

  const { data: account, error } = await supabase.from("accounts").select("*").maybeSingle<Account & { stripe_customer_id: string | null; stripe_subscription_id: string | null }>();
  if (error) dbError(error, "abonnement.checkout");
  if (!account) return fail(404, "Compte introuvable");
  // Le compte est partagé avec l'équipe : seul son propriétaire gère le paiement
  if (account.user_id !== user.id) return fail(403, "Seul le propriétaire du compte peut gérer l'abonnement.");

  const origin = siteOrigin(req);
  const admin = createAdminClient();
  const price = priceIdFor(body.plan);

  // Déjà abonné : on change le prix de l'abonnement existant, au prorata
  if (account.stripe_subscription_id && account.subscription_status === "active" && account.plan !== "essai") {
    if (account.plan === body.plan) return fail(400, "C'est déjà votre forfait.");
    const sub = await stripe().subscriptions.retrieve(account.stripe_subscription_id);
    const item = sub.items.data[0];
    if (!item) return fail(409, "Abonnement illisible : utilisez « Gérer mon abonnement ».");
    const updated = await stripe().subscriptions.update(sub.id, { items: [{ id: item.id, price }], proration_behavior: "create_prorations" });
    // Le compte est mis à jour tout de suite : la page de retour ne doit pas attendre le webhook
    await syncSubscription(updated, user.id);
    return NextResponse.json({ url: `${origin}/abonnement?paiement=modifie` });
  }

  let customer = account.stripe_customer_id;
  if (!customer) {
    const created = await stripe().customers.create({ email: user.email ?? undefined, metadata: { user_id: user.id } });
    customer = created.id;
    const { error: saveError } = await admin.from("accounts").update({ stripe_customer_id: customer }).eq("user_id", user.id);
    if (saveError) dbError(saveError, "abonnement.customer");
  }

  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer,
    client_reference_id: user.id,
    line_items: [{ price, quantity: 1 }],
    subscription_data: { metadata: { user_id: user.id } },
    locale: "fr",
    allow_promotion_codes: true,
    billing_address_collection: "required",
    tax_id_collection: { enabled: true },
    customer_update: { address: "auto", name: "auto" },
    success_url: `${origin}/api/abonnement/retour?paiement=ok`,
    cancel_url: `${origin}/abonnement?paiement=annule`,
  });
  if (!session.url) return fail(502, "Stripe n'a pas renvoyé d'adresse de paiement.");
  return NextResponse.json({ url: session.url });
});
