import type { ContentLanguage } from "./content-language";
import type { Source } from "./types";

export type FactStatus = "pending" | "approved" | "rejected";
export type FactOrigin = "brand" | "web";

export type Fact = {
  id: string;
  text: string;
  url: string;
  date: string;
  origin: FactOrigin;
  status: FactStatus;
};

export type FactFlag = {
  excerpt: string;
  reason: "unsupported" | "old";
  claim: string;
};

const NUMBER = /\b\d{1,3}(?:[ \u00a0.,]\d{3})*(?:[,.]\d+)?\s?(?:%|€|\$|ans|years|mois|months)?\b/;

export function brandFacts(sources: Source[]): Fact[] {
  return sources.filter((s) => s.text?.trim()).slice(0, 8).map((s, i) => ({
    id: `brand-${i}`,
    text: s.text.trim().slice(0, 280),
    url: s.url || "",
    date: s.fetched_at?.slice(0, 10) || new Date().toISOString().slice(0, 10),
    origin: "brand",
    status: "approved",
  }));
}

export function demoFacts(keyword: string, language: ContentLanguage): Fact[] {
  const k = keyword.trim() || (language === "en" ? "the topic" : "le sujet");
  if (language === "en") {
    return [
      { id: "web-1", text: `Teams that review ${k} monthly keep a shorter rewrite cycle.`, url: "https://example.com/sources/review-cycle", date: "2025-06-01", origin: "web", status: "pending" },
      { id: "web-2", text: `A typical page about ${k} cites two primary sources.`, url: "https://example.com/sources/citations", date: "2024-11-12", origin: "web", status: "pending" },
      { id: "web-3", text: `Older roundups still quote a 2014 benchmark for ${k}.`, url: "https://example.com/sources/old-benchmark", date: "2014-03-01", origin: "web", status: "pending" },
    ];
  }
  return [
    { id: "web-1", text: `Les équipes qui relisent ${k} chaque mois raccourcissent le cycle de réécriture.`, url: "https://example.com/sources/cycle", date: "2025-06-01", origin: "web", status: "pending" },
    { id: "web-2", text: `Une page type sur ${k} cite deux sources primaires.`, url: "https://example.com/sources/citations", date: "2024-11-12", origin: "web", status: "pending" },
    { id: "web-3", text: `D'anciens dossiers citent encore un repère de 2014 sur ${k}.`, url: "https://example.com/sources/ancien", date: "2014-03-01", origin: "web", status: "pending" },
  ];
}

/** Brand facts stay first and cannot be dropped by a web fact with the same text. */
export function mergeFacts(brand: Fact[], web: Fact[]): Fact[] {
  const seen = new Set(brand.map((f) => f.text.toLowerCase()));
  return [...brand, ...web.filter((f) => !seen.has(f.text.toLowerCase()))];
}

export function sourcesSection(facts: Fact[], language: ContentLanguage) {
  const approved = facts.filter((f) => f.status === "approved" && f.url);
  if (!approved.length) return "";
  const title = language === "en" ? "Sources" : "Sources";
  const lines = approved.map((f) => `- ${f.text} (${f.date}) — ${f.url}`);
  return `\n\n## ${title}\n\n${lines.join("\n")}\n`;
}

export function factPromptBlock(facts: Fact[], language: ContentLanguage) {
  const approved = facts.filter((f) => f.status === "approved");
  if (!approved.length) return "";
  const lines = approved.map((f) => `- ${f.text}${f.url ? ` [${f.url}]` : ""} (${f.date})`).join("\n");
  return language === "en"
    ? `Use only these approved facts. Brand facts outrank web facts. Cite each web fact with its URL. Do not invent numbers.\n${lines}`
    : `Utilise seulement ces faits validés. Les faits de la marque priment sur le web. Cite chaque fait web avec son URL. N'invente aucun chiffre.\n${lines}`;
}

function yearOf(text: string) {
  const match = text.match(/\b(19|20)\d{2}\b/);
  return match ? Number(match[0]) : null;
}

/** Flags numbers that have no source nearby, and dates older than maxAgeYears. */
export function factCheck(markdown: string, facts: Fact[], maxAgeYears = 5, now = new Date("2026-12-09T00:00:00.000Z")): FactFlag[] {
  const approved = facts.filter((f) => f.status === "approved");
  const flags: FactFlag[] = [];
  const sentences = markdown.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
  for (const sentence of sentences) {
    if (sentence.startsWith("#") || sentence.startsWith("- ")) continue;
    const year = yearOf(sentence);
    if (year && now.getUTCFullYear() - year > maxAgeYears) {
      flags.push({ excerpt: sentence.slice(0, 220), reason: "old", claim: String(year) });
      continue;
    }
    if (!NUMBER.test(sentence)) continue;
    const hasLink = /https?:\/\//.test(sentence) || approved.some((f) => sentence.includes(f.text.slice(0, 24)));
    if (!hasLink) flags.push({ excerpt: sentence.slice(0, 220), reason: "unsupported", claim: sentence.match(NUMBER)?.[0] ?? "" });
  }
  return flags.slice(0, 12);
}
