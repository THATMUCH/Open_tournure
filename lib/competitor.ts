import { Parser } from "htmlparser2";
import { crawlerUserAgent } from "./crawler";
import { normalizeUrl } from "./fetch-page";
import { safeFetch } from "./safe-fetch";

/** Adresses lues dans un plan de site : les pages (`<url>`) ou d'autres plans (`<sitemap>`). */
export function parseSitemap(xml: string) {
  const locs = (block: string) => [...block.matchAll(/<loc>\s*([^<\s][^<]*?)\s*<\/loc>/gi)].map((m) => m[1].replace(/&amp;/g, "&"));
  const isIndex = /<sitemapindex[\s>]/i.test(xml);
  return isIndex ? { urls: [] as string[], sitemaps: locs(xml) } : { urls: locs(xml), sitemaps: [] as string[] };
}

const CONTENT_PATH = /(blog|article|guide|actualit|ressource|conseil|news|post|magazine|dossier|astuce|tutoriel|comparatif|avis)/i;
const SITEMAP_PRIORITY = /(post|blog|article|guide|actualit|news|page)/i;

/** Pages de contenu : un dossier éditorial dans l'adresse, ou un titre long dans l'adresse (au moins 4 mots). */
export function isContentUrl(url: string) {
  try {
    const u = new URL(url);
    const parts = u.pathname.split("/").filter(Boolean);
    if (!parts.length || /\.(jpg|jpeg|png|gif|webp|svg|pdf|zip|xml)$/i.test(u.pathname)) return false;
    const last = parts[parts.length - 1];
    const words = last.split(/[-_]/).filter((w) => w.length > 1).length;
    return (CONTENT_PATH.test(u.pathname) && words >= 2) || words >= 4;
  } catch { return false; }
}

/** Titre approximatif tiré de l'adresse : « /blog/creer-un-podcast-pas-a-pas » → « creer un podcast pas a pas ». */
export function slugTitle(url: string) {
  try {
    const last = new URL(url).pathname.split("/").filter(Boolean).pop() ?? "";
    const text = decodeURIComponent(last).replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[-_+]+/g, " ").replace(/^\d{4,}\s+/, "").trim();
    return /^\d+$/.test(text) || text.length < 8 ? null : text;
  } catch { return null; }
}

/** Titre, H1, H2 et description d'une page HTML, en une passe (temps linéaire). */
export function extractHeadings(html: string) {
  const out = { title: "", h1: [] as string[], h2: [] as string[], description: "" };
  let tag: "title" | "h1" | "h2" | null = null;
  let buf = "";
  let markup = 0;
  const parser = new Parser({
    onopentag(name, attrs) {
      if (++markup > 30_000) { parser.pause(); return; }
      if (name === "meta" && attrs.name?.toLowerCase() === "description" && attrs.content) out.description = attrs.content.trim().slice(0, 300);
      if (name === "title" || name === "h1" || name === "h2") { tag = name; buf = ""; }
    },
    ontext(text) { if (tag) buf += text; },
    onclosetag(name) {
      if (name !== tag || !tag) return;
      const t = buf.replace(/\s+/g, " ").trim().slice(0, 200);
      if (t) { if (tag === "title") out.title = out.title || t; else out[tag].push(t); }
      tag = null;
    },
  }, { decodeEntities: true });
  for (let i = 0; i < html.length && out.h2.length < 40; i += 16_384) { parser.write(html.slice(i, i + 16_384)); if (markup > 30_000) break; }
  try { parser.end(); } catch { /* page tronquée */ }
  return out;
}

const UA = { "User-Agent": crawlerUserAgent() };

async function get(url: string, maxBytes: number, timeoutMs = 8000) {
  try {
    const res = await safeFetch(url, { headers: { ...UA, Accept: "text/html,application/xml,text/xml" }, timeoutMs, maxBytes, truncate: true });
    return res.ok ? await res.text() : null;
  } catch { return null; }
}

/** Lit un concurrent sans clé d'API : plan du site, titres tirés des adresses, titres et intertitres de quelques pages. */
export async function readCompetitor(input: string) {
  const base = normalizeUrl(input);
  const origin = base.origin;
  let urls: string[] = [];

  // Plan du site, avec un niveau d'index ; les plans d'articles passent en premier
  const queue = [`${origin}/sitemap.xml`, `${origin}/sitemap_index.xml`, `${origin}/wp-sitemap.xml`];
  const seen = new Set<string>();
  let fetched = 0;
  while (queue.length && fetched < 6 && urls.length < 3000) {
    const sm = queue.shift()!;
    if (seen.has(sm)) continue;
    seen.add(sm);
    fetched++;
    const xml = await get(sm, 1_500_000, 10000);
    if (!xml) continue;
    const parsed = parseSitemap(xml);
    urls.push(...parsed.urls);
    const children = parsed.sitemaps.filter((u) => { try { return new URL(u).hostname === base.hostname; } catch { return false; } });
    queue.unshift(...children.sort((a, b) => Number(SITEMAP_PRIORITY.test(b)) - Number(SITEMAP_PRIORITY.test(a))).slice(0, 3));
    if (urls.length) break;
  }
  urls = [...new Set(urls)];

  // Sans plan du site : les liens de la page d'accueil
  if (!urls.length) {
    const home = await get(origin, 1_000_000);
    if (home) {
      const links: string[] = [];
      for (const m of home.matchAll(/<a[^>]+href=["']([^"'#]+)["']/gi)) { try { const u = new URL(m[1], origin); if (u.hostname === base.hostname) links.push(u.origin + u.pathname); } catch { /* lien invalide */ } }
      urls = [...new Set(links)];
    }
  }

  const content = urls.filter(isContentUrl);
  const pool = content.length ? content : urls;
  const titles = [...new Set(pool.map(slugTitle).filter((t): t is string => !!t))].slice(0, 80);

  // Quelques pages réellement lues, réparties dans le plan du site
  const step = Math.max(1, Math.floor(pool.length / 8));
  const sample = pool.filter((_, i) => i % step === 0).slice(0, 8);
  const pages = await Promise.all(sample.map(async (u) => { const html = await get(u, 500_000); return html ? extractHeadings(html) : null; }));
  const read = pages.filter((p): p is ReturnType<typeof extractHeadings> => !!p);
  const headings = [...new Set(read.flatMap((p) => [p.title, ...p.h1, ...p.h2]).filter(Boolean))].slice(0, 60);

  return { domain: base.hostname.replace(/^www\./, ""), titles, headings, pagesRead: read.length, urlsFound: urls.length };
}

/** Ce que les gens tapent après un mot-clé, d'après le service de suggestion de Google (sans volume). */
export async function googleSuggest(query: string): Promise<string[]> {
  try {
    const res = await fetch(`https://suggestqueries.google.com/complete/search?client=firefox&hl=fr&gl=fr&q=${encodeURIComponent(query)}`, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return [];
    const data = (await res.json()) as [string, string[]];
    return Array.isArray(data?.[1]) ? data[1].filter((s) => typeof s === "string").slice(0, 10) : [];
  } catch { return []; }
}
