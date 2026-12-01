import { describe, expect, it } from "vitest";
import type Stripe from "stripe";
import { snapshot } from "@/lib/billing-sync";

const END = 1_800_000_000;
const sub = (over: Record<string, unknown>) =>
  ({ id: "sub_1", customer: "cus_1", status: "active", metadata: {}, cancel_at: null, cancel_at_period_end: false, items: { data: [{ price: { id: "price_x" }, current_period_end: END }] }, ...over }) as unknown as Stripe.Subscription;

describe("snapshot : résiliation programmée", () => {
  it("lit cancel_at (portail Stripe)", () => {
    expect(snapshot(sub({ cancel_at: END + 5 })).cancelAt).toBe(END + 5);
  });
  it("lit cancel_at_period_end (bouton de l'application) comme la fin de période", () => {
    expect(snapshot(sub({ cancel_at_period_end: true })).cancelAt).toBe(END);
  });
  it("ne signale rien sans résiliation", () => {
    expect(snapshot(sub({})).cancelAt).toBeNull();
  });
});
