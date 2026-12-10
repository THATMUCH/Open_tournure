"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Spinner } from "@/components/atoms/icons";

type Job = {
  id: string;
  kind: "produce" | "publish";
  status: "queued" | "running" | "failed" | "done" | "cancelled";
  article_id: string | null;
  topic_id: string | null;
  scheduled_for: string | null;
  attempts: number;
  last_error: string | null;
  model: string | null;
  run_log: { at: string; message: string; status: string }[];
};

export function QueueBoard({ profileId, forceReview, onForceReview }: {
  profileId: string;
  forceReview: boolean;
  onForceReview: (value: boolean) => void;
}) {
  const t = useTranslations("queue");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [when, setWhen] = useState("");
  const [articleId, setArticleId] = useState("");

  async function load() {
    const res = await fetch(`/api/jobs?profile_id=${profileId}`);
    if (!res.ok) return;
    const data = (await res.json()) as { jobs: Job[] };
    setJobs(data.jobs ?? []);
  }

  useEffect(() => { void load(); }, [profileId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function run() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/jobs/run", { method: "POST" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("failed"));
    } finally {
      setBusy(false);
    }
  }

  async function enqueue(event: React.FormEvent) {
    event.preventDefault();
    if (!articleId.trim()) return;
    setBusy(true);
    setError("");
    try {
      const scheduled_for = when ? new Date(when).toISOString() : undefined;
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile_id: profileId, action: "create", kind: "publish", article_id: articleId.trim(), scheduled_for }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error);
      setArticleId("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("failed"));
    } finally {
      setBusy(false);
    }
  }

  async function retry(id: string) {
    await fetch("/api/jobs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile_id: profileId, action: "retry", job_id: id, kind: "publish" }) });
    await load();
  }

  return (
    <section className="card card-pad stack gap-s" aria-labelledby="queue-title">
      <div className="row wrap justify-between gap-sm">
        <div className="stack gap-xxs">
          <h2 id="queue-title" className="fs-m">{t("title")}</h2>
          <p className="hint">{t("hint")}</p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => void run()}>
          {busy ? <Spinner size={14} /> : null}{t("run")}
        </button>
      </div>
      <label className="row justify-between gap-sm">
        <span>{t("forceReview")}</span>
        <button type="button" role="switch" className="switch" aria-checked={forceReview} onClick={() => onForceReview(!forceReview)} />
      </label>
      <form className="row wrap gap-xs" onSubmit={(event) => void enqueue(event)}>
        <input className="input" value={articleId} onChange={(e) => setArticleId(e.target.value)} placeholder={t("articlePlaceholder")} aria-label={t("articlePlaceholder")} />
        <input className="input" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} aria-label={t("when")} />
        <button className="btn btn-primary btn-sm" type="submit" disabled={busy}>{t("schedule")}</button>
      </form>
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      <ul className="stack gap-xxs list-reset">
        {jobs.length === 0 && <li className="hint">{t("empty")}</li>}
        {jobs.map((job) => (
          <li key={job.id} className="row wrap justify-between gap-xs fs-s">
            <span>{t(job.kind)} · {job.scheduled_for ? new Date(job.scheduled_for).toLocaleString() : t("soon")}</span>
            <span className={`badge ${job.status === "failed" ? "badge-warn" : job.status === "done" ? "badge-ok" : "badge-neutral"}`}>{job.status === "failed" ? t("statusFailed") : t(job.status)}</span>
            {job.last_error && <span className="hint">{job.last_error}</span>}
            {job.run_log?.at(-1)?.message && <span className="hint">{job.run_log.at(-1)?.message}</span>}
            {(job.status === "failed" || job.status === "cancelled") && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void retry(job.id)}>{t("retry")}</button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
