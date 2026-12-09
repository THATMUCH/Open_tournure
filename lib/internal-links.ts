import type { ContentLanguage } from "./content-language";
import { stopwords, wordsOf } from "./seo";

export type IndexedPage = {
  url: string;
  title: string;
  h1: string;
  summary: string;
  priority: boolean;
};

export type LinkSuggestion = {
  url: string;
  title: string;
  anchor: string;
  score: number;
};

const LINK = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;

export function normaliseUrl(input: string) {
  try {
    const url = new URL(input);
    url.hash = "";
    const path = url.pathname.replace(/\/+$/, "") || "/";
    return `${url.origin}${path}${url.search}`;
  } catch {
    return input.trim();
  }
}

export function siteHost(siteUrl: string | null | undefined) {
  if (!siteUrl) return "";
  try {
    return new URL(/^https?:\/\//i.test(siteUrl) ? siteUrl : `https://${siteUrl}`).host.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function parseSitemap(xml: string, limit = 200): string[] {
  const locs = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1].trim());
  const pages = locs.filter((url) => /^https?:\/\//i.test(url) && !/\.(jpg|jpeg|png|gif|webp|pdf|zip|xml)$/i.test(url));
  return [...new Set(pages.map(normaliseUrl))].slice(0, limit);
}

function docTokens(page: IndexedPage, language: ContentLanguage) {
  const stops = stopwords(language);
  return wordsOf(`${page.title} ${page.h1} ${page.summary}`, language).filter((w) => w.length > 2 && !stops.has(w));
}

/** Keyword ranking over the site index. Priority pages are boosted. No embeddings required. */
export function rankPages(query: string, pages: IndexedPage[], language: ContentLanguage) {
  const stops = stopwords(language);
  const q = [...new Set(wordsOf(query, language).filter((w) => w.length > 2 && !stops.has(w)))];
  if (!q.length || !pages.length) return pages.map((page) => ({ page, score: page.priority ? 0.2 : 0 }));
  const docs = pages.map((page) => docTokens(page, language));
  const avg = docs.reduce((n, d) => n + d.length, 0) / docs.length || 1;
  const df = new Map<string, number>();
  for (const doc of docs) for (const term of new Set(doc)) df.set(term, (df.get(term) ?? 0) + 1);
  const k1 = 1.2;
  const b = 0.75;
  return pages.map((page, i) => {
    const doc = docs[i];
    const tf = new Map<string, number>();
    for (const term of doc) tf.set(term, (tf.get(term) ?? 0) + 1);
    let score = 0;
    for (const term of q) {
      const f = tf.get(term) ?? 0;
      if (!f) continue;
      const n = df.get(term) ?? 0;
      const idf = Math.log(1 + (pages.length - n + 0.5) / (n + 0.5));
      score += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + b * (doc.length / avg))));
    }
    if (page.priority) score += 0.35;
    return { page, score };
  }).sort((a, b) => b.score - a.score);
}

export function suggestLinks(markdown: string, pages: IndexedPage[], query: string, language: ContentLanguage, limit = 6): LinkSuggestion[] {
  const used = new Set([...markdown.matchAll(LINK)].map((m) => normaliseUrl(m[2])));
  const ranked = rankPages(query || markdown.slice(0, 800), pages, language).filter((row) => !used.has(normaliseUrl(row.page.url)));
  const positive = ranked.filter((row) => row.score > 0);
  const pool = positive.length >= 3 ? positive : ranked;
  const count = Math.min(8, Math.max(Math.min(3, pool.length), Math.min(limit, pool.length)));
  return pool.slice(0, count).map((row) => ({
    url: row.page.url,
    title: row.page.title,
    anchor: anchorFor(markdown, row.page, language),
    score: Math.round(row.score * 100) / 100,
  }));
}

function anchorFor(markdown: string, page: IndexedPage, language: ContentLanguage) {
  const words = wordsOf(page.title, language).filter((w) => w.length > 3);
  const text = wordsOf(markdown, language);
  const hit = words.find((w) => text.includes(w));
  return hit ? page.title : page.title;
}

export function placeLink(markdown: string, suggestion: Pick<LinkSuggestion, "url" | "anchor">) {
  if (markdown.includes(suggestion.url)) return markdown;
  const escaped = suggestion.anchor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(escaped);
  if (re.test(markdown) && !markdown.includes(`[${suggestion.anchor}](`)) {
    return markdown.replace(re, `[${suggestion.anchor}](${suggestion.url})`);
  }
  return `${markdown.trim()}\n\n[${suggestion.anchor}](${suggestion.url})\n`;
}

/** Drops same-site links that are not in the index. External links stay. */
export function sanitizeInternalLinks(markdown: string, allowed: string[], siteUrl: string | null | undefined) {
  const host = siteHost(siteUrl);
  const allow = new Set(allowed.map(normaliseUrl));
  const removed: string[] = [];
  if (!host) return { markdown, removed };
  const next = markdown.replace(LINK, (full, anchor: string, url: string) => {
    let linkHost = "";
    try { linkHost = new URL(url).host.replace(/^www\./, ""); } catch { return full; }
    if (linkHost !== host) return full;
    if (allow.has(normaliseUrl(url))) return full;
    removed.push(url);
    return anchor;
  });
  return { markdown: next, removed };
}

export function demoPages(siteUrl: string | null | undefined, language: ContentLanguage): IndexedPage[] {
  const host = siteHost(siteUrl) || "example.com";
  const origin = `https://${host}`;
  if (language === "en") {
    return [
      { url: `${origin}/guides/editorial-method`, title: "Editorial method", h1: "A practical editorial method", summary: "How the team plans, writes and reviews articles.", priority: true },
      { url: `${origin}/services/content`, title: "Content services", h1: "Content services", summary: "What the studio delivers for a site.", priority: true },
      { url: `${origin}/blog/internal-links`, title: "Internal links", h1: "Why internal links matter", summary: "How to connect related pages without stuffing anchors.", priority: false },
      { url: `${origin}/about`, title: "About the studio", h1: "About", summary: "Who writes and who reviews.", priority: false },
    ];
  }
  return [
    { url: `${origin}/guides/methode-editoriale`, title: "Méthode éditoriale", h1: "Une méthode éditoriale concrète", summary: "Comment l'équipe planifie, rédige et relit.", priority: true },
    { url: `${origin}/services/contenu`, title: "Offre de contenu", h1: "Offre de contenu", summary: "Ce que le studio produit pour un site.", priority: true },
    { url: `${origin}/blog/liens-internes`, title: "Liens internes", h1: "Pourquoi les liens internes comptent", summary: "Relier les pages utiles sans forcer l'ancre.", priority: false },
    { url: `${origin}/a-propos`, title: "À propos", h1: "À propos", summary: "Qui écrit et qui relit.", priority: false },
  ];
}

export function linkPromptBlock(pages: IndexedPage[], language: ContentLanguage) {
  if (!pages.length) return "";
  const lines = pages.slice(0, 8).map((p) => `- ${p.title}: ${p.url}`).join("\n");
  return language === "en"
    ? `Internal links: use 3 to 8 of these URLs only, with a natural anchor. Do not invent any other URL on this site.\n${lines}`
    : `Liens internes : utilise seulement 3 à 8 de ces URL, avec une ancre naturelle. N'invente aucune autre URL de ce site.\n${lines}`;
}
