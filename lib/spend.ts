import type { SupabaseClient } from "@supabase/supabase-js";
import { costUsd, estimateTokens, IMAGE_USD, monthlySpendLimitUsd, spendWouldBlock } from "./pricing";

export class SpendCapError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SpendCapError";
  }
}

export type UsageRow = {
  profile_id: string | null;
  article_id: string | null;
  provider: string;
  model: string;
  kind: "text" | "image";
  tokens_in: number;
  tokens_out: number;
  cost_usd: number;
};

const SITE_MESSAGE = "Plafond de dépense du site atteint pour ce mois. Augmentez le plafond du site ou attendez le mois prochain.";
const ACCOUNT_MESSAGE = "Plafond MONTHLY_SPEND_LIMIT_USD atteint pour ce mois. Augmentez-le ou attendez le mois prochain.";

export function monthStartIso(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

export function isDemoSpend(): boolean {
  return process.env.AI_DEMO_MODE?.trim() === "1";
}

export async function monthUsage(supabase: SupabaseClient): Promise<UsageRow[]> {
  const { data } = await supabase
    .from("ai_usage")
    .select("profile_id, article_id, provider, model, kind, tokens_in, tokens_out, cost_usd")
    .gte("created_at", monthStartIso());
  return (data ?? []) as UsageRow[];
}

export function sumUsd(rows: UsageRow[], profileId?: string): number {
  return rows
    .filter((row) => !profileId || row.profile_id === profileId)
    .reduce((sum, row) => sum + Number(row.cost_usd || 0), 0);
}

/**
 * Blocks a paid call before it starts. Demo mode never blocks and records $0.
 * The account cap is MONTHLY_SPEND_LIMIT_USD. A site cap, when set, is checked too.
 */
export async function assertSpend(supabase: SupabaseClient, estimateUsd: number, profileId?: string) {
  if (isDemoSpend() || estimateUsd <= 0) return;
  const rows = await monthUsage(supabase);
  if (profileId) {
    const { data } = await supabase.from("brand_profiles").select("spend_limit_usd").eq("id", profileId).maybeSingle();
    const siteLimit = data?.spend_limit_usd == null ? null : Number(data.spend_limit_usd);
    if (spendWouldBlock(sumUsd(rows, profileId), estimateUsd, siteLimit)) throw new SpendCapError(SITE_MESSAGE);
  }
  if (spendWouldBlock(sumUsd(rows), estimateUsd, monthlySpendLimitUsd())) throw new SpendCapError(ACCOUNT_MESSAGE);
}

export async function recordUsage(supabase: SupabaseClient, row: UsageRow) {
  const cost = isDemoSpend() ? 0 : row.cost_usd;
  const { error } = await supabase.from("ai_usage").insert({ ...row, cost_usd: cost });
  if (error) console.error("[spend]", error.message);
}

export async function guardTextCall(
  supabase: SupabaseClient,
  modelId: string,
  provider: string,
  inputChars: number,
  maxTokens: number,
  scope?: { profileId?: string; articleId?: string },
) {
  const tokensIn = estimateTokens(inputChars);
  const estimate = isDemoSpend() || provider === "demo" ? 0 : costUsd(modelId, tokensIn, maxTokens);
  await assertSpend(supabase, estimate, scope?.profileId);
  return {
    tokensIn,
    async finish(output: string) {
      const tokensOut = estimateTokens(output.length);
      await recordUsage(supabase, {
        profile_id: scope?.profileId ?? null,
        article_id: scope?.articleId ?? null,
        provider,
        model: modelId,
        kind: "text",
        tokens_in: tokensIn,
        tokens_out: tokensOut,
        cost_usd: isDemoSpend() || provider === "demo" ? 0 : costUsd(modelId, tokensIn, tokensOut),
      });
    },
  };
}

export async function recordImageCall(supabase: SupabaseClient, scope: { profileId?: string; articleId?: string; model?: string }) {
  const estimate = isDemoSpend() ? 0 : IMAGE_USD;
  await assertSpend(supabase, estimate, scope.profileId);
  await recordUsage(supabase, {
    profile_id: scope.profileId ?? null,
    article_id: scope.articleId ?? null,
    provider: "gemini",
    model: scope.model ?? "gemini-image",
    kind: "image",
    tokens_in: 0,
    tokens_out: 0,
    cost_usd: estimate,
  });
}
