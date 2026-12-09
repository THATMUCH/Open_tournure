import type { ContentLanguage } from "./content-language";
import type { OutlineItem } from "./types";

export const contentTypes = ["blog", "howto", "listicle", "comparison", "review", "service", "local", "faq"] as const;
export type ContentType = (typeof contentTypes)[number];

export function contentTypeOf(value: string | null | undefined): ContentType {
  return (contentTypes as readonly string[]).includes(value ?? "") ? value as ContentType : "blog";
}

type Template = { length: number; outline: OutlineItem[]; rules: string };

const FR: Record<ContentType, Template> = {
  blog: { length: 1500, rules: "Article de blog : un angle, des exemples, une FAQ si la marque la demande.", outline: [{ level: 2, text: "Le contexte" }, { level: 2, text: "Ce qu'il faut retenir" }] },
  howto: { length: 1200, rules: "Tutoriel : étapes numérotées, une action par étape, le résultat attendu.", outline: [{ level: 2, text: "Ce qu'il vous faut" }, { level: 2, text: "Les étapes" }, { level: 3, text: "Étape 1" }, { level: 3, text: "Étape 2" }] },
  listicle: { length: 1400, rules: "Liste : chaque H2 est un item, avec un critère de choix.", outline: [{ level: 2, text: "1. Le premier critère" }, { level: 2, text: "2. Le deuxième critère" }] },
  comparison: { length: 1600, rules: "Comparatif : un tableau ou des critères identiques pour chaque option, puis une recommandation.", outline: [{ level: 2, text: "Les critères" }, { level: 2, text: "Option A" }, { level: 2, text: "Option B" }, { level: 2, text: "Laquelle choisir" }] },
  review: { length: 1300, rules: "Test : pour qui, points forts, limites, verdict. N'invente pas d'essai que la marque n'a pas fait.", outline: [{ level: 2, text: "Pour qui" }, { level: 2, text: "Points forts" }, { level: 2, text: "Limites" }, { level: 2, text: "Verdict" }] },
  service: { length: 900, rules: "Page service : le problème, l'offre, la preuve, l'appel à l'action. Pas de digression.", outline: [{ level: 2, text: "Le problème" }, { level: 2, text: "Ce que nous faisons" }, { level: 2, text: "La prochaine étape" }] },
  local: { length: 1000, rules: "Page locale : la ville, le service, une preuve de proximité, sans bourrage du nom de ville.", outline: [{ level: 2, text: "Le service sur place" }, { level: 2, text: "Comment venir" }, { level: 2, text: "Questions fréquentes" }] },
  faq: { length: 800, rules: "Page FAQ : chaque H2 est une question, la réponse tient en un paragraphe.", outline: [{ level: 2, text: "Question 1 ?" }, { level: 2, text: "Question 2 ?" }] },
};

const EN: Record<ContentType, Template> = {
  blog: { length: 1500, rules: "Blog post: one angle, examples, and an FAQ when the brand asks for one.", outline: [{ level: 2, text: "The context" }, { level: 2, text: "What to remember" }] },
  howto: { length: 1200, rules: "How-to: numbered steps, one action each, and the expected result.", outline: [{ level: 2, text: "What you need" }, { level: 2, text: "The steps" }, { level: 3, text: "Step 1" }, { level: 3, text: "Step 2" }] },
  listicle: { length: 1400, rules: "Listicle: each H2 is an item, with a reason to pick it.", outline: [{ level: 2, text: "1. The first criterion" }, { level: 2, text: "2. The second criterion" }] },
  comparison: { length: 1600, rules: "Comparison: the same criteria for each option, then a recommendation.", outline: [{ level: 2, text: "The criteria" }, { level: 2, text: "Option A" }, { level: 2, text: "Option B" }, { level: 2, text: "Which to choose" }] },
  review: { length: 1300, rules: "Review: who it is for, strengths, limits, verdict. Do not invent a test the brand did not run.", outline: [{ level: 2, text: "Who it is for" }, { level: 2, text: "Strengths" }, { level: 2, text: "Limits" }, { level: 2, text: "Verdict" }] },
  service: { length: 900, rules: "Service page: the problem, the offer, the proof, the next step. No detour.", outline: [{ level: 2, text: "The problem" }, { level: 2, text: "What we do" }, { level: 2, text: "The next step" }] },
  local: { length: 1000, rules: "Local page: the city, the service, a proof of proximity, without stuffing the city name.", outline: [{ level: 2, text: "The service on site" }, { level: 2, text: "How to get there" }, { level: 2, text: "Frequently asked questions" }] },
  faq: { length: 800, rules: "FAQ page: each H2 is a question, the answer is one paragraph.", outline: [{ level: 2, text: "Question 1?" }, { level: 2, text: "Question 2?" }] },
};

export function contentTypeTemplate(type: ContentType, language: ContentLanguage): Template {
  return language === "en" ? EN[type] : FR[type];
}

export function contentTypePrompt(type: ContentType, language: ContentLanguage) {
  const template = contentTypeTemplate(type, language);
  return language === "en"
    ? `Content type: ${type}. ${template.rules} Aim for about ${template.length} words.`
    : `Type de contenu : ${type}. ${template.rules} Vise environ ${template.length} mots.`;
}

/** Picks the dominant type from ranking titles. Blog is the fallback. */
export function suggestContentType(titles: string[]): ContentType {
  const text = titles.join(" \n ").toLowerCase();
  const rules: [ContentType, RegExp][] = [
    ["faq", /\bfaq\b|questions fréquentes|frequently asked/],
    ["howto", /how to|comment |guide étape|step by step|tutoriel|tutorial/],
    ["comparison", /\bvs\b|comparatif|comparison|versus/],
    ["review", /review|avis |test |verdict/],
    ["listicle", /\d+\s|best |meilleurs|top /],
    ["local", /near me|à proximité|in \w+ city|ville/],
    ["service", /service|pricing|tarif|prestation/],
  ];
  for (const [type, re] of rules) if (re.test(text)) return type;
  return "blog";
}
