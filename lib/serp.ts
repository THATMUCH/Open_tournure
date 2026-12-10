import type { ContentLanguage } from "./content-language";
import { demoBrief } from "./serp-fixtures";

export type SerpProviderId = "serper" | "serpapi" | "dataforseo";

export type SerpHeading = { level: 2 | 3; text: string };

export type SerpResult = {
  position: number;
  title: string;
  url: string;
  snippet: string;
  wordCount: number | null;
  headings: SerpHeading[];
};

export type SerpNotice = "live" | "demo" | "unconfigured" | "error";

export type SerpBrief = {
  keyword: string;
  language: ContentLanguage;
  country: string;
  source: SerpProviderId | "demo" | "none";
  notice: SerpNotice;
  results: SerpResult[];
  paa: string[];
  related: string[];
  suggestedLength: number | null;
  cached: boolean;
  fetchedAt: string;
};

export type SerpConfig = {
  provider: SerpProviderId | null;
  demo: boolean;
  country: string;
};

const PROVIDERS = new Set<SerpProviderId>(["serper", "serpapi", "dataforseo"]);

export type SerpEnv = Record<string, string | undefined>;

export function serpConfig(env: SerpEnv = process.env): SerpConfig {
  const raw = (env.SERP_PROVIDER ?? "").trim().toLowerCase();
  const key = (env.SERP_API_KEY ?? "").trim();
  const provider = PROVIDERS.has(raw as SerpProviderId) && key ? (raw as SerpProviderId) : null;
  const country = (env.SERP_COUNTRY ?? "fr").trim().toLowerCase() || "fr";
  return { provider, demo: env.AI_DEMO_MODE === "1", country };
}

/** Stable cache key without node:crypto, so the brief helpers can be imported from the browser. */
export function serpCacheKey(keyword: string, language: string, country: string) {
  const norm = `${language}:${country}:${keyword.trim().toLowerCase()}`;
  let hash = 2166136261;
  for (let i = 0; i < norm.length; i++) {
    hash ^= norm.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

const memory = new Map<string, { at: number; brief: SerpBrief }>();
const TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function readMemoryCache(key: string, now = Date.now()): SerpBrief | null {
  const hit = memory.get(key);
  if (!hit) return null;
  if (now - hit.at > TTL_MS) {
    memory.delete(key);
    return null;
  }
  return { ...hit.brief, cached: true };
}

export function writeMemoryCache(key: string, brief: SerpBrief, now = Date.now()) {
  memory.set(key, { at: now, brief: { ...brief, cached: false } });
}

export function clearSerpMemoryCache() {
  memory.clear();
}

export function suggestedLength(results: SerpResult[]): number | null {
  const counts = results.map((r) => r.wordCount).filter((n): n is number => typeof n === "number" && n > 0);
  if (!counts.length) return null;
  const sorted = [...counts].sort((a, b) => a - b);
  const mid = sorted[Math.floor(sorted.length / 2)];
  return Math.max(600, Math.min(4000, Math.round(mid / 100) * 100));
}

type FetchLike = (url: string, init?: RequestInit) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function organicFrom(items: unknown[], limit = 10): SerpResult[] {
  const out: SerpResult[] = [];
  for (const item of items) {
    const row = asRecord(item);
    const title = asString(row.title);
    const url = asString(row.link ?? row.url);
    if (!title || !url) continue;
    out.push({
      position: out.length + 1,
      title,
      url,
      snippet: asString(row.snippet ?? row.description),
      wordCount: null,
      headings: [],
    });
    if (out.length >= limit) break;
  }
  return out;
}

function questionsFrom(items: unknown[]): string[] {
  const out: string[] = [];
  for (const item of items) {
    if (typeof item === "string" && item.trim()) out.push(item.trim());
    else {
      const q = asString(asRecord(item).question ?? asRecord(item).title);
      if (q) out.push(q);
    }
  }
  return [...new Set(out)].slice(0, 12);
}

/** Maps a provider payload into a brief. Headings and word counts stay empty until a crawl fills them. */
export function parseSerpPayload(provider: SerpProviderId, keyword: string, language: ContentLanguage, country: string, payload: unknown): SerpBrief {
  const root = asRecord(payload);
  let organic: unknown[] = [];
  let paa: unknown[] = [];
  let related: unknown[] = [];

  if (provider === "serper") {
    organic = Array.isArray(root.organic) ? root.organic : [];
    paa = Array.isArray(root.peopleAlsoAsk) ? root.peopleAlsoAsk : [];
    related = Array.isArray(root.relatedSearches) ? root.relatedSearches : [];
  } else if (provider === "serpapi") {
    organic = Array.isArray(root.organic_results) ? root.organic_results : [];
    paa = Array.isArray(root.related_questions) ? root.related_questions : [];
    related = Array.isArray(root.related_searches) ? root.related_searches : [];
  } else {
    const tasks = Array.isArray(root.tasks) ? root.tasks : [];
    const first = asRecord(tasks[0]);
    const results = Array.isArray(first.result) ? first.result : [];
    const block = asRecord(results[0]);
    const items = Array.isArray(block.items) ? block.items : [];
    organic = items.filter((item) => asString(asRecord(item).type) === "organic" || asString(asRecord(item).url));
    paa = items.filter((item) => asString(asRecord(item).type) === "people_also_ask").flatMap((item) => {
      const nested = asRecord(item).items;
      return Array.isArray(nested) ? nested : [item];
    });
    related = items.filter((item) => asString(asRecord(item).type) === "related_searches");
  }

  const relatedQueries = related.map((item) => asString(asRecord(item).query ?? asRecord(item).title ?? item)).filter(Boolean);
  const results = organicFrom(organic);
  return {
    keyword,
    language,
    country,
    source: provider,
    notice: "live",
    results,
    paa: questionsFrom(paa),
    related: [...new Set(relatedQueries)].slice(0, 10),
    suggestedLength: null,
    cached: false,
    fetchedAt: new Date().toISOString(),
  };
}

const HL: Record<ContentLanguage, string> = { fr: "fr", en: "en" };
const GL: Record<string, string> = { fr: "fr", us: "us", uk: "uk", gb: "uk", de: "de", es: "es", ca: "ca" };

export async function fetchLiveSerp(opts: {
  provider: SerpProviderId;
  apiKey: string;
  keyword: string;
  language: ContentLanguage;
  country: string;
  fetchImpl?: FetchLike;
}): Promise<SerpBrief> {
  const fetchImpl = opts.fetchImpl ?? (globalThis.fetch as unknown as FetchLike);
  const gl = GL[opts.country] ?? opts.country;
  const hl = HL[opts.language];
  let url = "";
  let init: RequestInit = { method: "GET" };

  if (opts.provider === "serper") {
    url = "https://google.serper.dev/search";
    init = {
      method: "POST",
      headers: { "X-API-KEY": opts.apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ q: opts.keyword, gl, hl, num: 10 }),
    };
  } else if (opts.provider === "serpapi") {
    const params = new URLSearchParams({ engine: "google", q: opts.keyword, api_key: opts.apiKey, gl, hl, num: "10" });
    url = `https://serpapi.com/search.json?${params.toString()}`;
  } else {
    url = "https://api.dataforseo.com/v3/serp/google/organic/live/advanced";
    const token = opts.apiKey.includes(":") ? Buffer.from(opts.apiKey).toString("base64") : opts.apiKey;
    init = {
      method: "POST",
      headers: { Authorization: `Basic ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify([{ keyword: opts.keyword, language_code: hl, location_code: gl === "fr" ? 2250 : 2840, depth: 10 }]),
    };
  }

  const res = await fetchImpl(url, init);
  if (!res.ok) throw new Error(`SERP provider ${opts.provider} responded ${res.status}`);
  const payload = await res.json();
  const brief = parseSerpPayload(opts.provider, opts.keyword, opts.language, opts.country, payload);
  brief.suggestedLength = suggestedLength(brief.results);
  return brief;
}

export function emptyBrief(keyword: string, language: ContentLanguage, country: string, notice: SerpNotice): SerpBrief {
  return {
    keyword,
    language,
    country,
    source: "none",
    notice,
    results: [],
    paa: [],
    related: [],
    suggestedLength: null,
    cached: false,
    fetchedAt: new Date().toISOString(),
  };
}

/** Text block appended to the outline prompt. Empty when there is nothing to inject. */
export function briefPromptBlock(brief: SerpBrief | null | undefined): string {
  if (!brief || brief.notice === "unconfigured" || brief.notice === "error" || !brief.results.length) return "";
  const en = brief.language === "en";
  const lines = brief.results.slice(0, 8).map((r) => {
    const heads = r.headings.slice(0, 6).map((h) => `${h.level === 2 ? "H2" : "H3"}: ${h.text}`).join("; ");
    const words = r.wordCount ? (en ? `${r.wordCount} words` : `${r.wordCount} mots`) : "";
    return `- ${r.title} (${r.url})${words ? ` — ${words}` : ""}${heads ? ` — ${heads}` : ""}`;
  });
  const paa = brief.paa.slice(0, 8).map((q) => `- ${q}`).join("\n");
  const related = brief.related.slice(0, 8).join(", ");
  if (en) {
    return `Live search results for this keyword (use them as a brief, do not copy them):\n${lines.join("\n")}${paa ? `\nPeople Also Ask:\n${paa}` : ""}${related ? `\nRelated searches: ${related}` : ""}${brief.suggestedLength ? `\nTypical length of ranking pages: about ${brief.suggestedLength} words.` : ""}`;
  }
  return `Résultats réels pour ce mot-clé (brief à couvrir, sans recopier) :\n${lines.join("\n")}${paa ? `\nAutres questions posées :\n${paa}` : ""}${related ? `\nRecherches associées : ${related}` : ""}${brief.suggestedLength ? `\nLongueur typique des pages classées : environ ${brief.suggestedLength} mots.` : ""}`;
}

export async function loadSerpBrief(opts: {
  keyword: string;
  language: ContentLanguage;
  country?: string;
  env?: SerpEnv;
  fetchImpl?: FetchLike;
  now?: number;
}): Promise<SerpBrief> {
  const env = opts.env ?? process.env;
  const cfg = serpConfig(env);
  const country = (opts.country ?? cfg.country).toLowerCase();
  const keyword = opts.keyword.trim();
  const mode = cfg.demo ? "demo" : (cfg.provider ?? "none");
  const key = serpCacheKey(`${mode}\n${keyword}`, opts.language, country);
  const cached = readMemoryCache(key, opts.now);
  if (cached) return cached;

  if (cfg.demo || !cfg.provider) {
    const brief = cfg.demo ? demoBrief(keyword, opts.language, country) : emptyBrief(keyword, opts.language, country, "unconfigured");
    writeMemoryCache(key, brief, opts.now);
    return brief;
  }

  try {
    const brief = await fetchLiveSerp({
      provider: cfg.provider,
      apiKey: (env.SERP_API_KEY ?? "").trim(),
      keyword,
      language: opts.language,
      country,
      fetchImpl: opts.fetchImpl,
    });
    writeMemoryCache(key, brief, opts.now);
    return brief;
  } catch {
    return emptyBrief(keyword, opts.language, country, "error");
  }
}
