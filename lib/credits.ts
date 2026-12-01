import type { SupabaseClient } from "@supabase/supabase-js";
import { translate } from "./i18n/catalog";

export type Quota = "credit" | "image" | "analysis";
export type QuotaReason = "quota" | "no_account";
export type QuotaState = {
  left: number | null;
  used?: number;
  limit?: number | null;
  unlimited?: boolean;
  reason: QuotaReason | null;
};

export type QuotaLimits = {
  articles: number | null;
  images: number | null;
  analyses: number | null;
  sites: number | null;
};

const ENV_KEY: Record<Quota, string> = {
  credit: "MONTHLY_ARTICLES_LIMIT",
  image: "MONTHLY_IMAGES_LIMIT",
  analysis: "MONTHLY_ANALYSES_LIMIT",
};

/** Parses an optional positive integer limit from an environment variable. Missing/blank/<=0 means unlimited (`null`). */
export function parseOptionalLimit(raw: string | undefined): number | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n <= 0) return null;
  return n;
}

export function quotaLimitOf(kind: Quota): number | null {
  return parseOptionalLimit(process.env[ENV_KEY[kind]]);
}

export function quotaLimits(): QuotaLimits {
  return {
    articles: quotaLimitOf("credit"),
    images: quotaLimitOf("image"),
    analyses: quotaLimitOf("analysis"),
    sites: parseOptionalLimit(process.env.MAX_SITES),
  };
}

/** Whether a quota state allows proceeding (always true when unlimited). */
export function hasQuota(state: QuotaState | null | undefined): boolean {
  if (!state) return false;
  if (state.reason) return false;
  return Boolean(state.unlimited) || state.left === null || state.left > 0;
}

/**
 * Quotas are checked BEFORE work starts and consumed AFTER success: there are no refunds,
 * and an upstream failure (e.g. AI provider error) never costs the user anything.
 */
export async function quotaLeft(supabase: SupabaseClient, kind: Quota) {
  const { data, error } = await supabase.rpc("quota_left", { p_kind: kind, p_limit: quotaLimitOf(kind) });
  return { state: (data as QuotaState | null) ?? null, error };
}

/** Consumes one unit after successful work. `left` is -1 if the configured quota ran out in between (completed work is kept). */
export async function consumeQuota(supabase: SupabaseClient, kind: Quota) {
  const { data, error } = await supabase.rpc("consume_quota", { p_kind: kind, p_limit: quotaLimitOf(kind) });
  return { state: (data as QuotaState | null) ?? null, error };
}

/** Message shown when a configured quota blocks the work. Defaults to French so existing callers stay stable. */
export function quotaMessage(kind: Quota, reason: QuotaReason | null, locale?: string | null) {
  if (reason === "no_account") return translate(locale, "api.quotaUnavailable");
  return translate(locale, `errors.quota_${kind}`);
}
