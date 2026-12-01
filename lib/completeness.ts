import type { BrandProfile } from "./types";

export type CompletenessItem = { key: string; label: string; tab: string; weight: number; done: boolean };

/** Ce qui rend un profil « complet ». Les poids reflètent l'effet sur la qualité du texte. */
export function completeness(p: Pick<BrandProfile,
  "tones" | "words_preferred" | "words_avoided" | "instructions" | "sector" | "audience" | "offers" | "usp" |
  "keywords" | "sources" | "examples" | "author">) {
  const items: CompletenessItem[] = [
    { key: "tones", label: "Choisir le ton de la marque", tab: "identite", weight: 10, done: p.tones.length > 0 },
    { key: "words", label: "Lister au moins 3 mots à privilégier ou à éviter", tab: "identite", weight: 5, done: p.words_preferred.length + p.words_avoided.length >= 3 },
    { key: "instructions", label: "Ajouter des consignes libres", tab: "identite", weight: 5, done: !!p.instructions?.trim() },
    { key: "sector", label: "Décrire le secteur et la cible", tab: "business", weight: 10, done: !!p.sector?.trim() && !!p.audience?.trim() },
    { key: "offers", label: "Lister vos offres", tab: "business", weight: 5, done: p.offers.length > 0 },
    { key: "usp", label: "Dire ce qui vous distingue", tab: "business", weight: 5, done: !!p.usp?.trim() },
    { key: "keywords", label: "Indiquer vos mots-clés prioritaires", tab: "seo", weight: 10, done: p.keywords.length > 0 },
    { key: "sources", label: "Ajouter au moins deux sources de vérité", tab: "sources", weight: 20, done: p.sources.length >= 2 },
    { key: "author", label: "Présenter l'auteur des articles", tab: "auteur", weight: 5, done: !!p.author?.name?.trim() },
    { key: "examples1", label: "Ajouter un premier article de référence", tab: "exemples", weight: 10, done: p.examples.length >= 1 },
    { key: "examples2", label: "Ajouter un deuxième article de référence", tab: "exemples", weight: 10, done: p.examples.length >= 2 },
    { key: "examples3", label: "Ajouter un troisième article de référence", tab: "exemples", weight: 5, done: p.examples.length >= 3 },
  ];
  const pct = items.reduce((n, i) => n + (i.done ? i.weight : 0), 0);
  return { pct, items, missing: items.filter((i) => !i.done) };
}

/** Où compléter un élément : les mots-clés prioritaires se règlent dans la stratégie, le reste dans les paramètres du site. */
export function missingHref(profileId: string, tab: string) {
  return tab === "seo" ? "/contenu" : `/sites/${profileId}?onglet=${tab}`;
}
