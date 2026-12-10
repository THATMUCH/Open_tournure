import { api, fail } from "@/lib/api";
import { contentLanguage } from "@/lib/content-language";
import { suggestLinks, type IndexedPage } from "@/lib/internal-links";
import { buildIndex, indexedAt, readIndex, replaceIndex } from "@/lib/site-index";
import { indexBody } from "@/lib/schemas";
import type { BrandProfile } from "@/lib/types";

export const GET = api({ limit: ["index-read", 60, 3600] }, async ({ supabase, req }) => {
  const profileId = new URL(req.url).searchParams.get("profile_id") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(profileId)) return fail(400, "Site introuvable");
  const pages = await readIndex(supabase, profileId);
  return Response.json({ pages, indexedAt: await indexedAt(supabase, profileId) });
});

export const POST = api({ body: indexBody, limit: ["index", 20, 3600] }, async ({ supabase, body }) => {
  const { data: profile } = await supabase.from("brand_profiles").select("id, site_url, content_language, priority_pages").eq("id", body.profile_id).maybeSingle<Pick<BrandProfile, "id" | "site_url" | "content_language" | "priority_pages">>();
  if (!profile) return fail(404, "Site introuvable");
  const language = contentLanguage(profile.content_language);

  if (body.action === "suggest") {
    let pages = await readIndex(supabase, profile.id);
    if (!pages.length && process.env.AI_DEMO_MODE === "1") {
      pages = await buildIndex({ siteUrl: profile.site_url, priority: profile.priority_pages ?? [], language, demo: true });
    }
    const suggestions = suggestLinks(body.markdown ?? "", pages, body.keyword ?? "", language);
    return Response.json({ suggestions, indexedAt: await indexedAt(supabase, profile.id), source: pages.length ? "index" : "empty" });
  }

  const pages: IndexedPage[] = await buildIndex({
    siteUrl: profile.site_url,
    priority: profile.priority_pages ?? [],
    language,
    demo: process.env.AI_DEMO_MODE === "1",
  });
  await replaceIndex(supabase, profile.id, pages);
  return Response.json({ pages, indexedAt: new Date().toISOString(), count: pages.length });
});
