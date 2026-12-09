export type JobStatus = "queued" | "running" | "failed" | "done" | "cancelled";
export type JobKind = "produce" | "publish";

export type JobLog = { at: string; status: JobStatus | "retry"; message: string; model?: string; tokens?: number };

/** Autopilot publishes a CMS draft unless the user turned review off and turned auto-publish on. */
export function publishMode(autoPublish: boolean, forceReview: boolean): "draft" | "publish" {
  if (forceReview || !autoPublish) return "draft";
  return "publish";
}

/** Exponential backoff, capped at one hour. */
export function retryDelayMs(attempts: number) {
  const n = Math.max(1, attempts);
  return Math.min(60 * 60 * 1000, 30_000 * 2 ** (n - 1));
}

export function nextRunAfter(attempts: number, now = Date.now()) {
  return new Date(now + retryDelayMs(attempts)).toISOString();
}

export function appendLog(log: JobLog[], entry: JobLog, limit = 30): JobLog[] {
  return [...log, entry].slice(-limit);
}

export function canRetry(status: JobStatus) {
  return status === "failed" || status === "cancelled";
}
