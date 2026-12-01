import type { SupabaseClient } from "@supabase/supabase-js";
import type { Locale } from "@/i18n/locales";
import { t } from "./i18n/translate";

export type Quota = "credit" | "image" | "analysis";
export type QuotaReason = "trial_over" | "quota" | "no_subscription" | "no_account";
export type QuotaState = { left: number; reason: QuotaReason | null };

/**
 * Les quotas se vérifient AVANT le travail et se consomment APRÈS son succès : aucun remboursement n'existe,
 * et un échec (panne du modèle d'IA, par exemple) ne coûte rien à l'utilisateur.
 */
export async function quotaLeft(supabase: SupabaseClient, kind: Quota) {
  const { data, error } = await supabase.rpc("quota_left", { p_kind: kind });
  return { state: (data as QuotaState | null) ?? null, error };
}

/** Consomme une unité après un travail réussi. `left` vaut -1 si le quota s'est épuisé entre-temps (le travail reste acquis). */
export async function consumeQuota(supabase: SupabaseClient, kind: Quota) {
  const { data, error } = await supabase.rpc("consume_quota", { p_kind: kind });
  return { state: (data as QuotaState | null) ?? null, error };
}

const QUOTA_KEY: Record<Quota, string> = {
  credit: "Quota.articles",
  image: "Quota.images",
  analysis: "Quota.analyses",
};

/** Message shown when the quota does not allow the work to start. */
export function quotaMessage(kind: Quota, reason: QuotaReason | null, locale: Locale = "fr") {
  if (reason === "trial_over") return t(locale, "Quota.trialOver");
  if (reason === "no_subscription" || reason === "no_account") return t(locale, "Quota.noSubscription");
  return t(locale, QUOTA_KEY[kind]);
}
