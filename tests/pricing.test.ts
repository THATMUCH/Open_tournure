import { afterEach, describe, expect, it } from "vitest";
import { costUsd, estimateTokens, parseUsdLimit, priceFor, spendWouldBlock } from "../lib/pricing";

describe("price table", () => {
  afterEach(() => {
    delete process.env.AI_PRICE_OVERRIDES;
    delete process.env.MONTHLY_SPEND_LIMIT_USD;
  });

  it("estimates tokens from characters", () => {
    expect(estimateTokens(0)).toBe(1);
    expect(estimateTokens(8)).toBe(2);
  });

  it("prices a known model and falls back for an unknown one", () => {
    expect(costUsd("gpt-4.1-mini", 1_000_000, 0)).toBe(0.4);
    expect(costUsd("brand-new-model", 1_000_000, 0)).toBe(1);
    expect(priceFor("demo-local").in).toBe(0);
  });

  it("lets an env override replace a list price", () => {
    process.env.AI_PRICE_OVERRIDES = JSON.stringify({ "gpt-4.1": { in: 9, out: 9 } });
    expect(costUsd("gpt-4.1", 1_000_000, 0)).toBe(9);
  });

  it("blocks only when a cap would be crossed", () => {
    expect(spendWouldBlock(1, 0.5, null)).toBe(false);
    expect(spendWouldBlock(9.5, 0.6, 10)).toBe(true);
    expect(spendWouldBlock(9, 0.5, 10)).toBe(false);
    expect(parseUsdLimit("0")).toBeNull();
    expect(parseUsdLimit("12.5")).toBe(12.5);
  });
});
