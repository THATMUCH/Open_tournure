import { NextResponse } from "next/server";
import { getUserOr401 } from "@/lib/api";
import { syncCustomer } from "@/lib/billing-sync";
import { siteOrigin } from "@/lib/site-origin";
import { stripeConfigured } from "@/lib/stripe";

/**
 * Retour de Stripe Checkout : on lit l'abonnement chez Stripe et on met le compte à jour AVANT d'afficher
 * la page, sans attendre le webhook (qui peut arriver après l'affichage).
 */
export async function GET(req: Request) {
  const origin = siteOrigin(req);
  const paiement = new URL(req.url).searchParams.get("paiement") === "ok" ? "ok" : "annule";
  try {
    const { supabase, user } = await getUserOr401();
    if (user && paiement === "ok" && stripeConfigured()) {
      const { data } = await supabase.from("accounts").select("stripe_customer_id").maybeSingle<{ stripe_customer_id: string | null }>();
      if (data?.stripe_customer_id) await syncCustomer(data.stripe_customer_id, user.id);
    }
  } catch (e) {
    // Le webhook prendra le relais : on affiche quand même la page
    console.error("[abonnement.retour]", e instanceof Error ? e.message : e);
  }
  return NextResponse.redirect(`${origin}/abonnement?paiement=${paiement}`);
}
