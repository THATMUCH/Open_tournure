import type { ContentLanguage } from "./content-language";
import { stopwords, wordsOf } from "./seo";
import type { SerpBrief } from "./serp";

export type TermStatus = "missing" | "under" | "ok" | "over";

export type TermTarget = { term: string; min: number; max: number };

export type CoverageTerm = TermTarget & { count: number; status: TermStatus };

export type CoverageReport = {
  score: number;
  terms: CoverageTerm[];
  stuffing: boolean;
};

function tokens(text: string, language: ContentLanguage) {
  const stops = stopwords(language);
  return wordsOf(text, language).filter((w) => w.length >= 4 && !stops.has(w) && !/^\d+$/.test(w));
}

function ngrams(words: string[]) {
  const grams = [...words];
  for (let i = 0; i < words.length - 1; i++) grams.push(`${words[i]} ${words[i + 1]}`);
  return grams;
}

function countTerm(words: string[], term: string) {
  if (!term.includes(" ")) return words.filter((w) => w === term).length;
  const [a, b] = term.split(" ");
  let n = 0;
  for (let i = 0; i < words.length - 1; i++) if (words[i] === a && words[i + 1] === b) n++;
  return n;
}

/** Important terms shared by ranking pages, with a recommended usage range. */
export function termsFromBrief(brief: Pick<SerpBrief, "results"> | null | undefined, language: ContentLanguage, limit = 12): TermTarget[] {
  const docs = (brief?.results ?? []).map((r) => [r.title, r.snippet, ...r.headings.map((h) => h.text)].join(" ")).filter((t) => t.trim());
  if (docs.length < 1) return [];
  const parsed = docs.map((doc) => ngrams(tokens(doc, language)));
  const df = new Map<string, number>();
  const tfSum = new Map<string, number>();
  for (const grams of parsed) {
    const seen = new Set<string>();
    const tf = new Map<string, number>();
    for (const g of grams) tf.set(g, (tf.get(g) ?? 0) + 1);
    for (const [g, n] of tf) {
      seen.add(g);
      tfSum.set(g, (tfSum.get(g) ?? 0) + n);
    }
    for (const g of seen) df.set(g, (df.get(g) ?? 0) + 1);
  }
  const n = parsed.length;
  const ranked = [...df.entries()]
    .filter(([, d]) => d >= Math.min(2, n) || n === 1)
    .map(([term, d]) => ({
      term,
      score: ((tfSum.get(term) ?? 0) / n) * Math.log((n + 1) / d),
      avg: (tfSum.get(term) ?? 0) / d,
    }))
    .sort((a, b) => b.score - a.score || a.term.localeCompare(b.term))
    .slice(0, limit);

  return ranked.map((row) => {
    const min = Math.max(1, Math.round(row.avg));
    const max = Math.max(min + 1, Math.round(row.avg * 2));
    return { term: row.term, min, max };
  });
}

export function scoreCoverage(markdown: string, targets: TermTarget[], language: ContentLanguage): CoverageReport {
  const words = tokens(markdown, language);
  const terms: CoverageTerm[] = targets.map((target) => {
    const count = countTerm(words, target.term);
    const status: TermStatus = count === 0 ? "missing" : count < target.min ? "under" : count > target.max ? "over" : "ok";
    return { ...target, count, status };
  });
  if (!terms.length) return { score: 0, terms, stuffing: false };
  const points = terms.reduce((sum, term) => sum + (term.status === "ok" ? 1 : term.status === "under" ? 0.45 : term.status === "over" ? 0.2 : 0), 0);
  const over = terms.filter((t) => t.status === "over").length;
  const stuffing = over >= Math.max(2, Math.ceil(terms.length * 0.3)) || terms.some((t) => t.count > t.max * 2);
  return { score: Math.round((points / terms.length) * 100), terms, stuffing };
}
