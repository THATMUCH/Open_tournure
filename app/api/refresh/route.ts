import { z } from "zod";
import { api, fail, uuid } from "@/lib/api";
import { fetchPage } from "@/lib/fetch-page";
import { demoRefreshStats, rankRefresh, refreshDiff, type PageStat } from "@/lib/refresh";

const bodySchema = z.object({
  profile_id: uuid,
  action: z.enum(["snapshot", "import", "diff"]),
  url: z.string().max(2000).optional(),
  markdown: z.string().max(300_000).optional(),
  additions: z.array(z.string().max(200)).max(6).optional(),
});

export const GET = api({ limit: ["refresh-read", 60, 3600] }, async ({ supabase, req }) => {
  const profileId = new URL(req.url).searchParams.get("profile_id") ?? "";
  const { data: gsc } = await supabase.from("gsc_connections").select("id").eq("profile_id", profileId).maybeSingle();
  const demo = process.env.AI_DEMO_MODE === "1";
  if (!gsc && !demo) return Response.json({ hidden: true, items: [] });
  const { data } = await supabase.from("gsc_page_stats").select("url, title, clicks, previous_clicks, impressions, position, query").eq("profile_id", profileId);
  const stats: PageStat[] = (data ?? []).map((row) => ({
    url: row.url as string,
    title: (row.title as string) || (row.url as string),
    clicks: row.clicks as number,
    previousClicks: row.previous_clicks as number,
    impressions: row.impressions as number,
    position: Number(row.position),
    query: (row.query as string) || "",
  }));
  const items = rankRefresh(stats.length ? stats : demo ? demoRefreshStats() : []);
  return Response.json({ hidden: false, demo: demo && !stats.length, items });
});

export const POST = api({ body: bodySchema, limit: ["refresh", 20, 3600] }, async ({ supabase, body }) => {
  if (body.action === "diff") {
    return Response.json({ changes: refreshDiff(body.markdown ?? "", body.additions ?? ["Questions fréquentes", "What changed this year"]) });
  }
  if (body.action === "snapshot") {
    if (process.env.AI_DEMO_MODE !== "1") return fail(409, "Search Console is not syncing in this request. Connect it and store a weekly snapshot.");
    const week = new Date().toISOString().slice(0, 10);
    const rows = demoRefreshStats().map((stat) => ({
      profile_id: body.profile_id,
      url: stat.url,
      title: stat.title,
      week_start: week,
      clicks: stat.clicks,
      previous_clicks: stat.previousClicks,
      impressions: stat.impressions,
      position: stat.position,
      query: stat.query,
    }));
    const { error } = await supabase.from("gsc_page_stats").upsert(rows, { onConflict: "profile_id,url,week_start" });
    if (error) return fail(500, error.message);
    return Response.json({ items: rankRefresh(demoRefreshStats()), demo: true });
  }
  if (!body.url) return fail(400, "URL manquante");
  const page = await fetchPage(body.url, 12000);
  const { data, error } = await supabase.from("articles").insert({
    profile_id: body.profile_id,
    keyword: page.title.slice(0, 120) || body.url,
    title: page.title.slice(0, 200) || body.url,
    intent: "informer",
    target_length: 1200,
    outline: [],
    content_md: page.text,
    status: "brouillon",
    word_count: page.text.split(/\s+/).filter(Boolean).length,
    published_url: page.url,
  }).select("id").single();
  if (error || !data) return fail(500, error?.message ?? "Import impossible");
  return Response.json({ id: data.id, title: page.title });
});
