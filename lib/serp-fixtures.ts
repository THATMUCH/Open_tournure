import type { ContentLanguage } from "./content-language";
import type { SerpBrief, SerpResult } from "./serp";

function result(position: number, title: string, path: string, snippet: string, wordCount: number, h2: string[], h3: string[] = []): SerpResult {
  return {
    position,
    title,
    url: `https://example.com/${path}`,
    snippet,
    wordCount,
    headings: [
      ...h2.map((text) => ({ level: 2 as const, text })),
      ...h3.map((text) => ({ level: 3 as const, text })),
    ],
  };
}

/** Canned SERP used when AI_DEMO_MODE=1, so the brief panel works with no API key. */
export function demoBrief(keyword: string, language: ContentLanguage, country: string): SerpBrief {
  const k = keyword.trim() || (language === "en" ? "content strategy" : "stratégie éditoriale");
  const results = language === "en"
    ? [
        result(1, `${k}: a field guide`, "guides/field", `What ranking pages cover about ${k}.`, 1680, [`What ${k} actually means`, "A practical setup", "Mistakes teams repeat"], ["Set a baseline", "Pick one metric"]),
        result(2, `How to choose ${k} in 2026`, "compare/choose", "Comparison of approaches with criteria.", 1420, ["Criteria that matter", "A side-by-side comparison", "Who each option fits"]),
        result(3, `${k} checklist for small teams`, "checklists/small-teams", "Short checklist and examples.", 980, ["Before you start", "The weekly checklist", "Frequently asked questions"], ["How long does it take?"]),
        result(4, `Examples of ${k} that earned links`, "examples", "Annotated examples.", 1210, ["Example 1: a service page", "Example 2: a how-to", "What they share"]),
      ]
    : [
        result(1, `${k} : le guide de terrain`, "guides/terrain", `Ce que les pages classées couvrent sur ${k}.`, 1720, [`Ce que ${k} change vraiment`, "Mettre en place une méthode", "Les erreurs qui reviennent"], ["Poser une base", "Choisir un indicateur"]),
        result(2, `Comment choisir ${k} en 2026`, "comparer/choisir", "Comparaison avec des critères concrets.", 1490, ["Les critères qui comptent", "Comparatif", "À qui s'adresse chaque option"]),
        result(3, `Check-list ${k} pour une petite équipe`, "checklists/petite-equipe", "Une liste courte et des exemples.", 960, ["Avant de commencer", "La check-list de la semaine", "Questions fréquentes"], ["Combien de temps faut-il ?"]),
        result(4, `Exemples de ${k} qui ont obtenu des liens`, "exemples", "Exemples annotés.", 1180, ["Exemple 1 : page service", "Exemple 2 : tutoriel", "Ce qu'ils ont en commun"]),
      ];

  const paa = language === "en"
    ? [`How long should an article about ${k} be?`, `What is the difference between ${k} and a keyword list?`, `Can a small team run ${k} without extra tools?`, `Which metrics show that ${k} is working?`]
    : [`Quelle longueur viser pour un article sur ${k} ?`, `Quelle est la différence entre ${k} et une liste de mots-clés ?`, `Une petite équipe peut-elle tenir ${k} sans outil dédié ?`, `Quels indicateurs montrent que ${k} fonctionne ?`];

  const related = language === "en"
    ? [`${k} examples`, `${k} template`, `${k} vs checklist`, `best ${k} tools`]
    : [`${k} exemples`, `${k} modèle`, `${k} check-list`, `outils ${k}`];

  return {
    keyword: k,
    language,
    country,
    source: "demo",
    notice: "demo",
    results,
    paa,
    related,
    suggestedLength: 1500,
    cached: false,
    fetchedAt: "2026-12-09T00:00:00.000Z",
  };
}
