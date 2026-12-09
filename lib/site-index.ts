import type { SupabaseClient } from "@supabase/supabase-js";
import type { ContentLanguage } from "./content-language";
import { demoPages, normaliseUrl, parseSitemap, siteHost, type IndexedPage } from "./internal-links";
import { safeFetch } from "./safe-fetch";
import { crawlerUserAgent } from "./crawler";

export async function readIndex(supabase: SupabaseClient, profileId: string): Promise<IndexedPage[]> {
  const { data, error } = await supabase.from("site_pages").select("url, title, h1, summary, priority, indexed_at").eq("profile_id", profileId).order("priority", { ascending: false });
  if (error || !data) return [];
  return data.map((row) => ({
    url: row.url as string,
    title: (row.title as string) || "",
    h1: (row.h1 as string) || "",
    summary: (row.summary as string) || "",
    priority: Boolean(row.priority),
  }));
}

export async function indexedAt(supabase: SupabaseClient, profileId: string) {
  const { data } = await supabase.from("site_pages").select("indexed_at").eq("profile_id", profileId).order("indexed_at", { ascending: false }).limit(1).maybeSingle<{ indexed_at: string }>();
  return data?.indexed_at ?? null;
}

function priorityPages(urls: string[], siteUrl: string | null): IndexedPage[] {
  const host = siteHost(siteUrl);
  return urls.map((raw) => {
    const url = normaliseUrl(/^https?:\/\//i.test(raw) ? raw : `https://${host}${raw.startsWith("/") ? "" : "/"}${raw}`);
    const title = decodeURIComponent(url.split("/").filter(Boolean).pop() || url);
    return { url, title, h1: title, summary: "", priority: true };
  }).filter((page) => page.url.startsWith("http"));
}

/** Builds the index from the sitemap, then the crawler is unnecessary when the sitemap answers. Demo mode never calls the network. */
export async function buildIndex(opts: {
  siteUrl: string | null;
  priority: string[];
  language: ContentLanguage;
  demo: boolean;
}): Promise<IndexedPage[]> {
  const boosted = priorityPages(opts.priority, opts.siteUrl);
  if (opts.demo || !opts.siteUrl) {
    const pages = demoPages(opts.siteUrl, opts.language);
    const seen = new Set(pages.map((p) => p.url));
    return [...pages, ...boosted.filter((p) => !seen.has(p.url))];
  }
  const host = siteHost(opts.siteUrl);
  const origin = `https://${host}`;
  let urls: string[] = [];
  try {
    const res = await safeFetch(`${origin}/sitemap.xml`, {
      headers: { "User-Agent": crawlerUserAgent(), Accept: "application/xml,text/xml" },
      timeoutMs: 8000,
      maxBytes: 1_500_000,
    });
    if (res.ok) urls = parseSitemap(await res.text());
  } catch {
    urls = [];
  }
  const fromSitemap: IndexedPage[] = urls.slice(0, 80).map((url) => {
    const slug = decodeURIComponent(url.split("/").filter(Boolean).pop() || url);
    const title = slug.replace(/[-_]+/g, " ");
    return { url, title, h1: title, summary: "", priority: false };
  });
  const boostedUrls = new Set(boosted.map((p) => normaliseUrl(p.url)));
  return [
    ...boosted.map((p) => ({ ...p, url: normaliseUrl(p.url) })),
    ...fromSitemap.filter((p) => !boostedUrls.has(normaliseUrl(p.url))),
  ];
}

/** Pages the writer may link to. Demo mode falls back to fixtures when the index is empty. */
export async function linkTargets(supabase: SupabaseClient, profile: { id: string; site_url: string | null; content_language?: string | null; priority_pages?: string[] }) {
  const stored = await readIndex(supabase, profile.id);
  if (stored.length) return stored;
  if (process.env.AI_DEMO_MODE === "1") {
    return buildIndex({
      siteUrl: profile.site_url,
      priority: profile.priority_pages ?? [],
      language: (profile.content_language === "en" ? "en" : "fr"),
      demo: true,
    });
  }
  return priorityPages(profile.priority_pages ?? [], profile.site_url);
}

export async function replaceIndex(supabase: SupabaseClient, profileId: string, pages: IndexedPage[]) {
  await supabase.from("site_pages").delete().eq("profile_id", profileId);
  if (!pages.length) return;
  const now = new Date().toISOString();
  const rows = pages.map((page) => ({
    profile_id: profileId,
    url: normaliseUrl(page.url),
    title: page.title.slice(0, 200),
    h1: page.h1.slice(0, 200),
    summary: page.summary.slice(0, 500),
    priority: page.priority,
    indexed_at: now,
  }));
  const { error } = await supabase.from("site_pages").insert(rows);
  if (error) throw new Error(error.message);
}
