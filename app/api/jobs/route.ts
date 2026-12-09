import { api, fail } from "@/lib/api";
import { canRetry } from "@/lib/queue";
import { jobBody } from "@/lib/schemas";

export const GET = api({ limit: ["jobs-read", 120, 3600] }, async ({ supabase, req }) => {
  const profileId = new URL(req.url).searchParams.get("profile_id");
  let query = supabase.from("jobs").select("id, kind, status, article_id, topic_id, scheduled_for, run_after, attempts, last_error, model, tokens_in, tokens_out, run_log, created_at").order("created_at", { ascending: false }).limit(50);
  if (profileId) query = query.eq("profile_id", profileId);
  const { data, error } = await query;
  if (error) return fail(500, error.message);
  return Response.json({ jobs: data ?? [] });
});

export const POST = api({ body: jobBody, limit: ["jobs", 40, 3600] }, async ({ supabase, body }) => {
  if (body.action === "retry") {
    const { data: job } = await supabase.from("jobs").select("id, status").eq("id", body.job_id ?? "").maybeSingle<{ id: string; status: "queued" | "running" | "failed" | "done" | "cancelled" }>();
    if (!job || !canRetry(job.status)) return fail(409, "Cette tâche ne peut pas être relancée.");
    const { error } = await supabase.from("jobs").update({ status: "queued", run_after: new Date().toISOString(), last_error: null, updated_at: new Date().toISOString() }).eq("id", job.id);
    if (error) return fail(500, error.message);
    return Response.json({ ok: true });
  }
  if (body.action === "cancel") {
    const { error } = await supabase.from("jobs").update({ status: "cancelled", updated_at: new Date().toISOString() }).eq("id", body.job_id ?? "").eq("status", "queued");
    if (error) return fail(500, error.message);
    return Response.json({ ok: true });
  }
  const { data, error } = await supabase.from("jobs").insert({
    profile_id: body.profile_id,
    kind: body.kind,
    article_id: body.article_id ?? null,
    topic_id: body.topic_id ?? null,
    scheduled_for: body.scheduled_for ?? null,
    run_after: body.scheduled_for ?? new Date().toISOString(),
    payload: {},
  }).select("id, status, kind, scheduled_for").single();
  if (error || !data) return fail(500, error?.message ?? "Tâche impossible");
  return Response.json(data);
});
