import type { SupabaseClient } from "@supabase/supabase-js";
import { contentLanguage } from "./content-language";
import { appendLog, nextRunAfter, publishMode, type JobLog, type JobStatus } from "./queue";
import { produceTopic } from "./produce";
import type { BrandProfile } from "./types";

type JobRow = {
  id: string;
  profile_id: string;
  kind: "produce" | "publish";
  status: JobStatus;
  article_id: string | null;
  topic_id: string | null;
  scheduled_for: string | null;
  attempts: number;
  max_attempts: number;
  run_log: JobLog[];
};

function log(message: string, status: JobLog["status"]): JobLog {
  return { at: new Date().toISOString(), status, message, model: process.env.AI_DEMO_MODE === "1" ? "demo" : undefined, tokens: 0 };
}

async function finish(supabase: SupabaseClient, job: JobRow, status: JobStatus, message: string, extra: Record<string, unknown> = {}) {
  const run_log = appendLog(job.run_log ?? [], log(message, status === "queued" ? "retry" : status));
  await supabase.from("jobs").update({
    status,
    last_error: status === "done" ? null : message,
    run_log,
    updated_at: new Date().toISOString(),
    model: process.env.AI_DEMO_MODE === "1" ? "demo" : null,
    ...extra,
  }).eq("id", job.id);
}

/** Runs due jobs for the signed-in workspace. Safe to call from a cron that forwards a user session, or from the Run button. */
export async function runDueJobs(supabase: SupabaseClient, userId: string, limit = 5) {
  const now = new Date().toISOString();
  const { data, error } = await supabase.from("jobs").select("*").in("status", ["queued"]).lte("run_after", now).order("run_after", { ascending: true }).limit(limit);
  if (error) throw new Error(error.message);
  const jobs = (data ?? []) as JobRow[];
  const results: { id: string; status: JobStatus }[] = [];
  for (const job of jobs) {
    const attempts = (job.attempts ?? 0) + 1;
    await supabase.from("jobs").update({ status: "running", attempts, updated_at: now }).eq("id", job.id);
    try {
      if (job.kind === "produce" && job.topic_id) {
        if (process.env.AI_DEMO_MODE === "1") {
          const { data: topic } = await supabase.from("strategy_topics").select("keyword, title, intent").eq("id", job.topic_id).maybeSingle<{ keyword: string; title: string; intent: "informer" | "comparer" | "acheter" }>();
          let articleId: string | null = null;
          if (topic) {
            const { data: article } = await supabase.from("articles").insert({
              profile_id: job.profile_id,
              keyword: topic.keyword,
              title: topic.title || topic.keyword,
              intent: topic.intent || "informer",
              target_length: 800,
              outline: [],
              content_md: `Demo draft about ${topic.keyword}.`,
              content_type: "blog",
              status: "brouillon",
              word_count: 6,
            }).select("id").single();
            articleId = article?.id ?? null;
          }
          await supabase.from("strategy_topics").update({ status: "pret", ...(articleId ? { article_id: articleId } : {}) }).eq("id", job.topic_id);
          await finish(supabase, job, "done", "Demo mode: draft saved without a model call.", articleId ? { article_id: articleId } : {});
          results.push({ id: job.id, status: "done" });
          continue;
        }
        const produced = await produceTopic(supabase, userId, job.topic_id);
        if (!produced.ok) throw new Error(produced.message);
        await finish(supabase, job, "done", `Article ${produced.articleId} drafted.`, { article_id: produced.articleId });
        results.push({ id: job.id, status: "done" });
        continue;
      }
      if (job.kind === "publish" && job.article_id) {
        const { data: profile } = await supabase.from("brand_profiles").select("auto_publish, force_review, content_language").eq("id", job.profile_id).maybeSingle<Pick<BrandProfile, "auto_publish" | "force_review" | "content_language">>();
        const mode = publishMode(profile?.auto_publish === true, profile?.force_review !== false);
        if (process.env.AI_DEMO_MODE === "1") {
          const status = mode === "publish" ? "publie" : "brouillon_cms";
          await supabase.from("articles").update({ status }).eq("id", job.article_id);
          const lang = contentLanguage(profile?.content_language);
          const message = lang === "en" ? `Demo mode: would send a ${mode} to WordPress or Sanity.` : `Mode démo : enverrait un ${mode === "draft" ? "brouillon" : "article en ligne"} vers WordPress ou Sanity.`;
          await finish(supabase, job, "done", message);
          results.push({ id: job.id, status: "done" });
          continue;
        }
        const { dispatchPublish } = await import("./dispatch-publish");
        const link = await dispatchPublish(supabase, job.article_id, mode, job.scheduled_for);
        await finish(supabase, job, "done", link);
        results.push({ id: job.id, status: "done" });
        continue;
      }
      throw new Error("Job is missing its topic or article.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Job failed";
      if (attempts < (job.max_attempts ?? 4)) {
        await finish(supabase, job, "queued", message, { run_after: nextRunAfter(attempts) });
        results.push({ id: job.id, status: "queued" });
      } else {
        await finish(supabase, job, "failed", message);
        if (job.topic_id) await supabase.from("strategy_topics").update({ status: "echec" }).eq("id", job.topic_id);
        results.push({ id: job.id, status: "failed" });
      }
    }
  }
  return results;
}
