import type { ContentLanguage } from "./content-language";
import { translate } from "./i18n/catalog";

/** Live SEO analysis. Readability and stop words follow the article language, labels follow the UI locale. */

export const GENERIC_PATTERNS: string[] = [
  "dans le monde d'aujourd'hui",
  "dans le monde actuel",
  "à l'ère du numérique",
  "de nos jours",
  "il est important de noter",
  "il est essentiel de",
  "il va sans dire",
  "plus que jamais",
  "en constante évolution",
  "véritable allié",
  "allié de choix",
  "incontournable",
  "n'hésitez pas à",
  "dans cet article, nous allons",
  "que vous soyez",
  "en conclusion",
  "révolutionn",
  "un large éventail",
  "une multitude de",
  "booster",
];

export const GENERIC_PATTERNS_EN: string[] = [
  "in today's world",
  "in the current world",
  "in the digital age",
  "nowadays",
  "it is important to note",
  "it is essential to",
  "it goes without saying",
  "more than ever",
  "constantly evolving",
  "a true ally",
  "ally of choice",
  "game-changer",
  "don't hesitate to",
  "in this article, we will",
  "whether you are",
  "in conclusion",
  "revolutioniz",
  "a wide range",
  "a multitude of",
  "boost your",
];

const STOPWORDS_EN = new Set(["the", "a", "an", "of", "and", "or", "to", "in", "for", "on", "with", "by", "from", "at", "as", "is", "are", "was", "were", "be", "this", "that", "these", "those", "your", "our", "their", "its", "it", "you", "we", "they", "his", "her", "not", "but", "if"]);

export type SeoAlert = { kind: "generic" | "avoided" | "meta" | "structure"; message: string; excerpt?: string };

export type SeoReport = {
  score: number;
  words: number;
  density: number;
  readability: number;
  readabilityLabel: string;
  h2: number;
  keywordInIntro: boolean;
  titleLength: number;
  descLength: number;
  alerts: SeoAlert[];
};

const norm = (s: string) => s.toLowerCase().replace(/[’]/g, "'");

export function plainText(md: string) {
  return md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_`>#\[\]()!-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function countWords(text: string) {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

function syllables(word: string) {
  const m = word.toLowerCase().match(/[aeiouyàâäéèêëîïôöùûüœæ]+/g);
  return Math.max(1, m ? m.length : 1);
}

/** Rough English syllable count: vowel groups, silent final e dropped. */
function syllablesEn(word: string) {
  const w = word.toLowerCase().replace(/[^a-z]/g, "").replace(/e$/, "");
  const m = w.match(/[aeiouy]+/g);
  return Math.max(1, m ? m.length : 1);
}

/**
 * Readability from 0 to 100.
 * French: Kandel and Moles. English: Flesch reading ease.
 */
export function readability(text: string, language: ContentLanguage = "fr") {
  const sentences = text.split(/[.!?…]+\s/).filter((s) => s.trim().length > 0).length || 1;
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return 0;
  const syl = words.reduce((n, w) => n + (language === "en" ? syllablesEn(w) : syllables(w)), 0);
  const penalty = language === "en" ? 84.6 : 73.6;
  const base = language === "en" ? 206.835 : 207;
  const score = base - 1.015 * (words.length / sentences) - penalty * (syl / words.length);
  return Math.max(0, Math.min(100, Math.round(score)));
}

function readabilityLabel(r: number, locale?: string | null) {
  if (r >= 70) return translate(locale, "seo.easy");
  if (r >= 50) return translate(locale, "seo.fairlyEasy");
  if (r >= 30) return translate(locale, "seo.dense");
  return translate(locale, "seo.hard");
}

const STOPWORDS = new Set(["le", "la", "les", "un", "une", "des", "du", "de", "d", "l", "et", "ou", "a", "au", "aux", "en", "pour", "sur", "dans", "par", "avec", "ses", "son", "sa", "ces", "ce", "cette", "que", "qui", "votre", "vos", "notre", "nos", "mon", "ma", "mes"]);

export function stopwords(language: ContentLanguage) {
  return language === "en" ? STOPWORDS_EN : STOPWORDS;
}

/** Words without accents. French collapses a trailing s or x; English collapses a trailing s only. */
export function wordsOf(s: string, language: ContentLanguage = "fr") {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean)
    .map((w) => {
      if (w.length <= 3) return w;
      if (language === "en") return w.endsWith("ss") ? w : w.replace(/s$/, "");
      return w.replace(/(s|x)$/, "");
    });
}

/**
 * Nombre de fois où le mot-clé apparaît dans le texte, sous ses formes naturelles : accents, pluriel et mots outils
 * intercalés (« le thé matcha et ses bienfaits » contient « thé matcha bienfaits »). Tous les mots du mot-clé doivent
 * se trouver dans une fenêtre de quelques mots.
 */
export function keywordOccurrences(text: string, keyword: string, language: ContentLanguage = "fr") {
  const stops = stopwords(language);
  const all = wordsOf(keyword, language);
  const terms = all.filter((w) => !stops.has(w));
  const key = terms.length ? terms : all;
  if (!key.length) return 0;
  const tokens = wordsOf(text, language);
  const span = key.length + 3;
  const set = new Set(key);
  let n = 0;
  for (let i = 0; i < tokens.length; ) {
    if (!set.has(tokens[i])) { i++; continue; }
    const seen = new Set<string>();
    for (let j = i; j < Math.min(tokens.length, i + span); j++) if (set.has(tokens[j])) seen.add(tokens[j]);
    if (seen.size === set.size) { n++; i += span; } else i++;
  }
  return n;
}

/** Repère les phrases contenant un tic d'écriture générique ou un mot que la marque veut éviter. */
export function findGenericPassages(md: string, avoided: string[] = [], language: ContentLanguage = "fr") {
  const sentences = plainText(md).split(/(?<=[.!?…])\s+/);
  const patterns = language === "en" ? GENERIC_PATTERNS_EN : GENERIC_PATTERNS;
  const out: { sentence: string; reason: "generic" | "avoided"; match: string }[] = [];
  for (const s of sentences) {
    const low = norm(s);
    const g = patterns.find((p) => low.includes(p));
    if (g) { out.push({ sentence: s, reason: "generic", match: g }); continue; }
    const a = avoided.find((w) => w && low.includes(norm(w)));
    if (a) out.push({ sentence: s, reason: "avoided", match: a });
  }
  return out;
}

export function analyse(params: {
  markdown: string;
  keyword: string;
  targetLength: number;
  metaTitle: string;
  metaDescription: string;
  avoided?: string[];
  /** Article language: formula, stop words and generic phrases. */
  language?: ContentLanguage;
  /** Interface language for the sentences shown next to the score. */
  locale?: string | null;
}): SeoReport {
  const { markdown, keyword, targetLength, metaTitle, metaDescription } = params;
  const language = params.language ?? "fr";
  const locale = params.locale ?? language;
  const text = plainText(markdown);
  const words = countWords(text);
  const kw = keyword.trim();
  const occ = kw ? keywordOccurrences(text, kw, language) : 0;
  const kwWords = Math.max(1, wordsOf(kw, language).filter((w) => !stopwords(language).has(w)).length);
  const density = words ? (occ * kwWords * 100) / words : 0;
  const read = readability(text, language);
  const h2 = (markdown.match(/^##\s+/gm) || []).length;
  const intro = text.split(/\s+/).slice(0, 100).join(" ");
  const keywordInIntro = !!kw && keywordOccurrences(intro, kw, language) > 0;

  const alerts: SeoAlert[] = [];
  for (const g of findGenericPassages(markdown, params.avoided, language)) {
    alerts.push({
      kind: g.reason,
      message: g.reason === "generic"
        ? translate(locale, "seo.generic")
        : translate(locale, "seo.avoided", { word: g.match }),
      excerpt: g.sentence,
    });
  }
  if (metaTitle.length > 60) alerts.push({ kind: "meta", message: translate(locale, "seo.titleLong") });
  if (metaDescription.length > 155) alerts.push({ kind: "meta", message: translate(locale, "seo.descriptionLong") });
  if (!metaDescription) alerts.push({ kind: "meta", message: translate(locale, "seo.descriptionEmpty") });
  if (words > 400 && h2 < 2) alerts.push({ kind: "structure", message: translate(locale, "seo.needHeadings") });

  // Score sur 100
  const lengthScore = Math.min(1, words / Math.max(300, targetLength)) * 25;
  const densityScore = density >= 0.6 && density <= 2 ? 15 : density > 0 ? 7 : 0;
  const readScore = (Math.min(read, 80) / 80) * 20;
  const structureScore = Math.min(h2, 4) * 3.75; // 15
  const introScore = keywordInIntro ? 10 : 0;
  const metaScore =
    (metaTitle && metaTitle.length <= 60 ? 5 : 0) +
    (metaDescription && metaDescription.length <= 155 ? 5 : 0) +
    (kw && keywordOccurrences(metaTitle, kw) > 0 ? 5 : 0);
  const penalty = Math.min(15, alerts.filter((a) => a.kind === "generic" || a.kind === "avoided").length * 5);
  const score = Math.max(0, Math.round(lengthScore + densityScore + readScore + structureScore + introScore + metaScore - penalty));

  return {
    score: Math.min(100, score),
    words,
    density: Math.round(density * 10) / 10,
    readability: read,
    readabilityLabel: readabilityLabel(read, locale),
    h2,
    keywordInIntro,
    titleLength: metaTitle.length,
    descLength: metaDescription.length,
    alerts,
  };
}
