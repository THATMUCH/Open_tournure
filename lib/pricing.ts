/** Estimated USD per million tokens. Public list prices, easy to override. Not a bill. */

export type ModelPrice = { in: number; out: number };

const PRICES: Record<string, ModelPrice> = {
  "claude-opus-5-5": { in: 15, out: 75 },
  "claude-sonnet-5-5": { in: 3, out: 15 },
  "gpt-4.1": { in: 2, out: 8 },
  "gpt-4.1-mini": { in: 0.4, out: 1.6 },
  "gemini-2.5-pro": { in: 1.25, out: 10 },
  "gemini-2.5-flash": { in: 0.15, out: 0.6 },
  "mistral-large-latest": { in: 2, out: 6 },
  "mistral-small-latest": { in: 0.1, out: 0.3 },
  "demo-local": { in: 0, out: 0 },
};

const FALLBACK: ModelPrice = { in: 1, out: 3 };

/** Flat estimate for one generated image when the image model has no token price. */
export const IMAGE_USD = 0.04;

export function parseUsdLimit(raw: string | undefined): number | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

export function priceOverrides(raw = process.env.AI_PRICE_OVERRIDES): Record<string, ModelPrice> {
  if (!raw?.trim()) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, { in?: number; out?: number }>;
    const out: Record<string, ModelPrice> = {};
    for (const [id, price] of Object.entries(parsed)) {
      if (typeof price?.in === "number" && typeof price?.out === "number") out[id] = { in: price.in, out: price.out };
    }
    return out;
  } catch {
    return {};
  }
}

export function priceFor(modelId: string, overrides = priceOverrides()): ModelPrice {
  if (overrides[modelId]) return overrides[modelId];
  if (PRICES[modelId]) return PRICES[modelId];
  const prefix = Object.keys({ ...PRICES, ...overrides }).find((id) => modelId.startsWith(id));
  return (prefix && (overrides[prefix] ?? PRICES[prefix])) || FALLBACK;
}

export function estimateTokens(chars: number): number {
  return Math.max(1, Math.ceil(Math.max(0, chars) / 4));
}

export function costUsd(modelId: string, tokensIn: number, tokensOut: number, overrides = priceOverrides()): number {
  const price = priceFor(modelId, overrides);
  const usd = (tokensIn * price.in + tokensOut * price.out) / 1_000_000;
  return Math.round(usd * 1_000_000) / 1_000_000;
}

/** True when this call would cross a configured cap. A missing cap never blocks. */
export function spendWouldBlock(spentUsd: number, estimateUsd: number, limitUsd: number | null): boolean {
  if (limitUsd == null) return false;
  return spentUsd + estimateUsd > limitUsd;
}

export function monthlySpendLimitUsd(): number | null {
  return parseUsdLimit(process.env.MONTHLY_SPEND_LIMIT_USD);
}

export function documentedPrices(): Record<string, ModelPrice> {
  return { ...PRICES };
}
