import type { Locale } from "@/i18n/locales";
import { t } from "./i18n/translate";
import type { BrandProfile } from "./types";

export type CompletenessItem = { key: string; label: string; tab: string; weight: number; done: boolean };

/** Ce qui rend un profil « complet ». Les poids reflètent l'effet sur la qualité du texte. */
export function completeness(p: Pick<BrandProfile,
  "tones" | "words_preferred" | "words_avoided" | "instructions" | "sector" | "audience" | "offers" | "usp" |
  "keywords" | "sources" | "examples" | "author">, locale: Locale = "fr") {
  const item = (key: string, tab: string, weight: number, done: boolean): CompletenessItem =>
    ({ key, label: t(locale, `Completeness.${key}`), tab, weight, done });
  const items: CompletenessItem[] = [
    item("tones", "identite", 10, p.tones.length > 0),
    item("words", "identite", 5, p.words_preferred.length + p.words_avoided.length >= 3),
    item("instructions", "identite", 5, !!p.instructions?.trim()),
    item("sector", "business", 10, !!p.sector?.trim() && !!p.audience?.trim()),
    item("offers", "business", 5, p.offers.length > 0),
    item("usp", "business", 5, !!p.usp?.trim()),
    item("keywords", "seo", 10, p.keywords.length > 0),
    item("sources", "sources", 20, p.sources.length >= 2),
    item("author", "auteur", 5, !!p.author?.name?.trim()),
    item("examples1", "exemples", 10, p.examples.length >= 1),
    item("examples2", "exemples", 10, p.examples.length >= 2),
    item("examples3", "exemples", 5, p.examples.length >= 3),
  ];
  const pct = items.reduce((n, i) => n + (i.done ? i.weight : 0), 0);
  return { pct, items, missing: items.filter((i) => !i.done) };
}

/** Où compléter un élément : les mots-clés prioritaires se règlent dans la stratégie, le reste dans les paramètres du site. */
export function missingHref(profileId: string, tab: string) {
  return tab === "seo" ? "/contenu" : `/sites/${profileId}?onglet=${tab}`;
}
