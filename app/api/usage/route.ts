import { z } from "zod";
import { api, fail, uuid } from "@/lib/api";
import { monthUsage, sumUsd, type UsageRow } from "@/lib/spend";

const capSchema = z.object({
  profile_id: uuid,
  spend_limit_usd: z.number().positive().max(1_000_000).nullable(),
});

function group(rows: UsageRow[]) {
  const byProvider = new Map<string, number>();
  const bySite = new Map<string, { usd: number; tokens: number }>();
  for (const row of rows) {
    byProvider.set(row.provider, (byProvider.get(row.provider) ?? 0) + Number(row.cost_usd));
    const site = row.profile_id ?? "";
    const current = bySite.get(site) ?? { usd: 0, tokens: 0 };
    current.usd += Number(row.cost_usd);
    current.tokens += row.tokens_in + row.tokens_out;
    bySite.set(site, current);
  }
  return {
    month_usd: sumUsd(rows),
    by_provider: [...byProvider.entries()].map(([provider, usd]) => ({ provider, usd })),
    by_site: [...bySite.entries()].map(([profile_id, value]) => ({ profile_id: profile_id || null, ...value })),
  };
}

export const GET = api({ limit: ["usage-read", 60, 3600] }, async ({ supabase, req }) => {
  const articleId = new URL(req.url).searchParams.get("article_id");
  const rows = await monthUsage(supabase);
  if (!articleId) return Response.json(group(rows));
  const calls = rows.filter((row) => row.article_id === articleId);
  return Response.json({
    calls,
    tokens: calls.reduce((sum, row) => sum + row.tokens_in + row.tokens_out, 0),
    cost_usd: sumUsd(calls),
  });
});

export const POST = api({ body: capSchema, limit: ["usage-cap", 30, 3600] }, async ({ supabase, body }) => {
  const { error } = await supabase.from("brand_profiles").update({ spend_limit_usd: body.spend_limit_usd }).eq("id", body.profile_id);
  if (error) return fail(500, error.message);
  return Response.json({ ok: true });
});
