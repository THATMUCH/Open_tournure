import { api, fail } from "@/lib/api";
import { contentLanguage } from "@/lib/content-language";
import { serpBody } from "@/lib/schemas";
import { loadSerpBrief, readMemoryCache, serpCacheKey, serpConfig, writeMemoryCache, type SerpBrief } from "@/lib/serp";
import type { BrandProfile } from "@/lib/types";

const TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const POST = api({ body: serpBody, limit: ["serp", 30, 3600] }, async ({ supabase, body }) => {
  const { data: profile } = await supabase.from("brand_profiles").select("id, content_language").eq("id", body.profile_id).maybeSingle<Pick<BrandProfile, "id" | "content_language">>();
  if (!profile) return fail(404, "Site introuvable");
  const language = contentLanguage(body.language ?? profile.content_language);
  const country = (body.country ?? serpConfig().country).toLowerCase();
  const key = serpCacheKey(body.keyword, language, country);

  const { data: row } = await supabase
    .from("serp_cache")
    .select("payload, created_at")
    .eq("cache_key", key)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ payload: SerpBrief; created_at: string }>();

  if (row?.payload && Date.now() - new Date(row.created_at).getTime() < TTL_MS) {
    return Response.json({ ...row.payload, cached: true });
  }

  const mem = readMemoryCache(key);
  if (mem) return Response.json(mem);

  const brief = await loadSerpBrief({ keyword: body.keyword, language, country });
  writeMemoryCache(key, brief);
  if (brief.notice === "live" || brief.notice === "demo") {
    const { error } = await supabase.from("serp_cache").upsert({
      cache_key: key,
      keyword: body.keyword,
      language,
      country,
      payload: brief,
      created_at: new Date().toISOString(),
    }, { onConflict: "user_id,cache_key" });
    if (error) console.error("[serp.cache]", error.message);
  }
  return Response.json(brief);
});
