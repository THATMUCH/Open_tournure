import type { Locale } from "@/i18n/locales";
import type { ContentLanguage } from "./content-language";
import { t } from "./i18n/translate";

/** SEO analysis computed in the browser while the article is written. */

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
  "in the world of today",
  "in this day and age",
  "it is important to note",
  "it is essential to",
  "it goes without saying",
  "more than ever",
  "ever-evolving",
  "game changer",
  "look no further",
  "don't hesitate to",
  "in this article, we will",
  "whether you are",
  "in conclusion",
  "a wide range of",
  "a myriad of",
  "unlock your",
  "take it to the next level",
];

export type SeoAlert = { kind: "generic" | "avoided" | "meta" | "structure"; message: string; excerpt?: string };

export type SeoReport = {
  score: number;
  words: number;
  density: number; // en %
  readability: number; // 0 à 100 (Kandel et Moles)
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

function syllablesFr(word: string) {
  const m = word.toLowerCase().match(/[aeiouyàâäéèêëîïôöùûüœæ]+/g);
  return Math.max(1, m ? m.length : 1);
}

/** Rough English syllable count for Flesch reading ease (vowel groups, silent final e). */
function syllablesEn(word: string) {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 1;
  const groups = w.match(/[aeiouy]+/g);
  let n = groups ? groups.length : 1;
  if (w.endsWith("e") && !w.endsWith("le") && n > 1) n -= 1;
  return Math.max(1, n);
}

/** Kandel-Moles (French adaptation of Flesch) or Flesch reading ease for English. */
export function readability(text: string, language: ContentLanguage = "fr") {
  const sentences = text.split(/[.!?…]+\s/).filter((s) => s.trim().length > 0).length || 1;
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return 0;
  const count = language === "en" ? syllablesEn : syllablesFr;
  const syl = words.reduce((n, w) => n + count(w), 0);
  const score = language === "en"
    ? 206.835 - 1.015 * (words.length / sentences) - 84.6 * (syl / words.length)
    : 207 - 1.015 * (words.length / sentences) - 73.6 * (syl / words.length);
  return Math.max(0, Math.min(100, Math.round(score)));
}

function readabilityLabel(r: number, locale: Locale) {
  if (r >= 70) return t(locale, "Seo.easy");
  if (r >= 50) return t(locale, "Seo.fairlyEasy");
  if (r >= 30) return t(locale, "Seo.dense");
  return t(locale, "Seo.hard");
}

const STOPWORDS_FR = new Set(["le", "la", "les", "un", "une", "des", "du", "de", "d", "l", "et", "ou", "a", "au", "aux", "en", "pour", "sur", "dans", "par", "avec", "ses", "son", "sa", "ces", "ce", "cette", "que", "qui", "votre", "vos", "notre", "nos", "mon", "ma", "mes"]);
const STOPWORDS_EN = new Set(["the", "a", "an", "of", "and", "or", "to", "in", "for", "on", "with", "at", "by", "from", "as", "is", "are", "was", "were", "be", "this", "that", "these", "those", "your", "our", "their", "its", "it", "you"]);

function stopwords(language: ContentLanguage) {
  return language === "en" ? STOPWORDS_EN : STOPWORDS_FR;
}

/** Mots d'un texte sans accents ni ponctuation, ramenés au singulier (« bienfaits » et « bienfait » comptent pour un). */
export function wordsOf(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean)
    .map((w) => (w.length > 3 ? w.replace(/(s|x)$/, "") : w));
}

/**
 * Nombre de fois où le mot-clé apparaît dans le texte, sous ses formes naturelles : accents, pluriel et mots outils
 * intercalés (« le thé matcha et ses bienfaits » contient « thé matcha bienfaits »). Tous les mots du mot-clé doivent
 * se trouver dans une fenêtre de quelques mots.
 */
export function keywordOccurrences(text: string, keyword: string, language: ContentLanguage = "fr") {
  const ignored = stopwords(language);
  const all = wordsOf(keyword);
  const terms = all.filter((w) => !ignored.has(w));
  const key = terms.length ? terms : all;
  if (!key.length) return 0;
  const tokens = wordsOf(text);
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
  const patterns = language === "en" ? GENERIC_PATTERNS_EN : GENERIC_PATTERNS;
  const sentences = plainText(md).split(/(?<=[.!?…])\s+/);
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
  /** Language the article is written in. Chooses Flesch vs Kandel-Moles, stop words and generic phrases. */
  language?: ContentLanguage;
  /** Interface locale used for the labels in the report. */
  locale?: Locale;
}): SeoReport {
  const { markdown, keyword, targetLength, metaTitle, metaDescription } = params;
  const language = params.language ?? "fr";
  const locale = params.locale ?? "fr";
  const ignored = stopwords(language);
  const text = plainText(markdown);
  const words = countWords(text);
  const kw = keyword.trim();
  const occ = kw ? keywordOccurrences(text, kw, language) : 0;
  const kwWords = Math.max(1, wordsOf(kw).filter((w) => !ignored.has(w)).length);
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
        ? t(locale, "Seo.generic")
        : t(locale, "Seo.avoided", { word: g.match }),
      excerpt: g.sentence,
    });
  }
  if (metaTitle.length > 60) alerts.push({ kind: "meta", message: t(locale, "Seo.titleLong") });
  if (metaDescription.length > 155) alerts.push({ kind: "meta", message: t(locale, "Seo.descriptionLong") });
  if (!metaDescription) alerts.push({ kind: "meta", message: t(locale, "Seo.descriptionEmpty") });
  if (words > 400 && h2 < 2) alerts.push({ kind: "structure", message: t(locale, "Seo.needHeadings") });

  // Score sur 100
  const lengthScore = Math.min(1, words / Math.max(300, targetLength)) * 25;
  const densityScore = density >= 0.6 && density <= 2 ? 15 : density > 0 ? 7 : 0;
  const readScore = (Math.min(read, 80) / 80) * 20;
  const structureScore = Math.min(h2, 4) * 3.75; // 15
  const introScore = keywordInIntro ? 10 : 0;
  const metaScore =
    (metaTitle && metaTitle.length <= 60 ? 5 : 0) +
    (metaDescription && metaDescription.length <= 155 ? 5 : 0) +
    (kw && keywordOccurrences(metaTitle, kw, language) > 0 ? 5 : 0);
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
