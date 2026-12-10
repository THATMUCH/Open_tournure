import { z } from "zod";
import { api, fail, uuid } from "@/lib/api";
import { dryRun, estimateUsd, reviewRows, type BulkRow } from "@/lib/bulk";
import { hasQuota, quotaLeft, quotaMessage } from "@/lib/credits";

const rowSchema = z.object({
  keyword: z.string().max(200),
  title: z.string().max(200).optional(),
  extra: z.string().max(500).optional(),
  outline: z.string().max(4000).optional(),
  length: z.number().int().min(300).max(6000).nullable().optional(),
  publishDate: z.string().max(20).optional(),
  category: z.string().max(120).optional(),
  errors: z.array(z.string()).max(10).optional(),
  line: z.number().int().optional(),
});

const bodySchema = z.object({
  profile_id: uuid,
  rows: z.array(rowSchema).min(1).max(120),
  dry_run: z.boolean().optional(),
  schedule: z.boolean().optional(),
  template: z.object({ title: z.string().max(300).optional(), outline: z.string().max(4000).optional() }).optional(),
  save_as: z.string().trim().max(80).optional(),
});

export const GET = api({ limit: ["bulk-read", 60, 3600] }, async ({ supabase, req }) => {
  const profileId = new URL(req.url).searchParams.get("profile_id");
  const { data } = await supabase.from("bulk_templates").select("id, name, title_template, outline_template").eq("profile_id", profileId ?? "").order("created_at", { ascending: false });
  return Response.json({ templates: data ?? [] });
});

export const POST = api({ body: bodySchema, limit: ["bulk", 20, 3600] }, async ({ supabase, body }) => {
  const rows = body.rows.map((row, i) => ({
    line: row.line ?? i + 1,
    keyword: row.keyword,
    title: row.title ?? "",
    extra: row.extra ?? "",
    outline: row.outline ?? "",
    length: row.length ?? null,
    publishDate: row.publishDate ?? "",
    category: row.category ?? "",
    errors: row.errors ?? [],
  })) as BulkRow[];
  const review = reviewRows(rows);
  if (body.save_as) {
    await supabase.from("bulk_templates").insert({
      profile_id: body.profile_id,
      name: body.save_as,
      title_template: body.template?.title ?? "",
      outline_template: body.template?.outline ?? "",
    });
  }
  const preview = dryRun(review.rows, body.template);
  if (body.dry_run || !review.ready) {
    return Response.json({ ...review, preview, estimate_usd: estimateUsd(review.rows.length), demo: process.env.AI_DEMO_MODE === "1" });
  }

  const { state, error } = await quotaLeft(supabase, "credit");
  if (error || !state) return fail(500, "Quota indisponible");
  if (!hasQuota(state) || (state.left !== null && state.left < review.rows.length)) {
    return fail(402, quotaMessage("credit", state.reason ?? "quota"));
  }

  const created: string[] = [];
  for (const row of review.rows) {
    const title = preview.find((item) => item.line === row.line)?.title || row.title || row.keyword;
    const { data: topic, error: topicError } = await supabase.from("strategy_topics").insert({
      profile_id: body.profile_id,
      keyword: row.keyword,
      title,
      reason: row.extra || "bulk",
      intent: "informer",
      source: "manuel",
      planned_for: row.publishDate || null,
      status: "valide",
    }).select("id").single();
    if (topicError || !topic) return fail(500, topicError?.message ?? "Sujet impossible");
    const { error: jobError } = await supabase.from("jobs").insert({
      profile_id: body.profile_id,
      kind: "produce",
      topic_id: topic.id,
      scheduled_for: row.publishDate ? `${row.publishDate}T08:00:00.000Z` : null,
      run_after: new Date().toISOString(),
      payload: { category: row.category, schedule: Boolean(body.schedule && row.publishDate) },
    });
    if (jobError) return fail(500, jobError.message);
    created.push(topic.id);
  }
  return Response.json({ ...review, preview, queued: created.length, estimate_usd: estimateUsd(review.rows.length), demo: process.env.AI_DEMO_MODE === "1" });
});
