import { api, fail } from "@/lib/api";
import { runDueJobs } from "@/lib/job-runner";

export const POST = api({ limit: ["jobs-run", 30, 3600] }, async ({ supabase, user, req }) => {
  const secret = process.env.CRON_SECRET?.trim();
  const header = req.headers.get("x-cron-secret");
  if (secret && header && header !== secret) return fail(401, "Cron secret refused");
  const results = await runDueJobs(supabase, user.id);
  return Response.json({ results, demo: process.env.AI_DEMO_MODE === "1" });
});
