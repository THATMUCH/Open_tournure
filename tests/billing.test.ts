import { describe, expect, it } from "vitest";
import { accountPatch, accountStatus, type PreviousAccount, type SubscriptionSnapshot } from "@/lib/billing";

const END = 1_800_000_000; // fin de période (secondes)
const sub = (over: Partial<SubscriptionSnapshot> = {}): SubscriptionSnapshot => ({
  id: "sub_1", customerId: "cus_1", status: "active", priceId: "price_x", plan: "essentiel", currentPeriodEnd: END, cancelAt: null, ...over,
});
const prev = (over: Partial<PreviousAccount> = {}): PreviousAccount => ({ plan: "essentiel", status: "active", currentPeriodEnd: new Date(END * 1000).toISOString(), ...over });

describe("accountStatus", () => {
  it("traduit les statuts Stripe", () => {
    expect(accountStatus("active")).toBe("active");
    expect(accountStatus("trialing")).toBe("active");
    expect(accountStatus("past_due")).toBe("past_due");
    expect(accountStatus("canceled")).toBe("canceled");
    expect(accountStatus("unpaid")).toBe("canceled");
    expect(accountStatus("incomplete")).toBeNull();
  });
});

describe("accountPatch", () => {
  it("active le forfait et remet les compteurs à zéro au sortir de l'essai", () => {
    const p = accountPatch(sub({ plan: "image" }), prev({ plan: "essai", status: "trialing", currentPeriodEnd: null }), new Date("2026-10-19T10:00:00Z"))!;
    expect(p).toMatchObject({ plan: "image", subscription_status: "active", monthly_credits: 15, monthly_images: 60, monthly_analyses: 10, credits_used: 0, images_used: 0, analyses_used: 0, period_start: "2026-10-19", stripe_customer_id: "cus_1", cancel_at: null });
  });
  it("garde les compteurs d'un abonné qui change de forfait en cours de cycle", () => {
    const p = accountPatch(sub({ plan: "image" }), prev())!;
    expect(p).not.toHaveProperty("credits_used");
    expect(p.monthly_images).toBe(60);
  });
  it("remet les compteurs à zéro au renouvellement (la fin de période avance)", () => {
    const p = accountPatch(sub({ currentPeriodEnd: END + 30 * 86400 }), prev(), new Date("2026-11-19T00:00:00Z"))!;
    expect(p).toMatchObject({ credits_used: 0, images_used: 0, analyses_used: 0, period_start: "2026-11-19" });
  });
  it("remet à zéro le premier cycle d'un compte déjà actif sans abonnement Stripe", () => {
    const p = accountPatch(sub(), prev({ currentPeriodEnd: null }))!;
    expect(p).toMatchObject({ credits_used: 0 });
  });
  it("enregistre la résiliation prévue en fin de période, sans couper l'accès", () => {
    const p = accountPatch(sub({ cancelAt: END }), prev())!;
    expect(p.subscription_status).toBe("active");
    expect(p.cancel_at).toBe(new Date(END * 1000).toISOString());
  });
  it("ferme l'accès quand l'abonnement est terminé", () => {
    const p = accountPatch(sub({ status: "canceled" }), prev({ plan: "image" }))!;
    expect(p).toMatchObject({ subscription_status: "canceled", stripe_subscription_id: null, cancel_at: null, monthly_credits: 0, monthly_images: 0, monthly_analyses: 0 });
    expect(p).not.toHaveProperty("plan");
  });
  it("repart à zéro quand on se réabonne après une résiliation", () => {
    const p = accountPatch(sub({ plan: "image", currentPeriodEnd: END + 86400 * 30 }), prev({ status: "canceled" }))!;
    expect(p).toMatchObject({ credits_used: 0, monthly_images: 60, subscription_status: "active" });
  });
  it("ignore un paiement incomplet", () => {
    expect(accountPatch(sub({ status: "incomplete" }), prev({ plan: "essai" }))).toBeNull();
  });
});
