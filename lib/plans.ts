import { MAX_PROFILES } from "./limits";

export type PlanId = "essentiel" | "image";

export type PlanInfo = {
  id: PlanId;
  name: string;
  price: number;
  tagline: string;
  articles: number;
  images: number;
  analyses: number;
  profiles: number;
  features: string[];
};

/** Les forfaits proposés. Les quotas réels d'un compte sont dans `accounts` ; ceux-ci servent à l'affichage. */
export const PLANS: Record<PlanId, PlanInfo> = {
  essentiel: {
    id: "essentiel", name: "Essentiel", price: 29, articles: 15, images: 15, analyses: 10, profiles: MAX_PROFILES,
    tagline: "Des articles qui sonnent comme votre marque, avec une image à la une pour chacun.",
    features: [
      "15 articles par mois",
      "Une image à la une par article (15 images par mois)",
      "10 analyses de mots-clés par mois",
      `Jusqu’à ${MAX_PROFILES} sites`,
      "Export Markdown, HTML et Word",
      "Publication WordPress et Sanity",
    ],
  },
  image: {
    id: "image", name: "Complet", price: 45, articles: 15, images: 60, analyses: 10, profiles: MAX_PROFILES,
    tagline: "Tout l’Essentiel, avec des images dans le texte et des textes pour les réseaux sociaux.",
    features: [
      "Tout le forfait Essentiel",
      "60 images par mois : à la une et dans le texte de l’article",
      "Textes pour les réseaux sociaux : LinkedIn, Instagram, Facebook et X",
    ],
  },
};

/** Essai gratuit des nouveaux comptes : une seule fois, jamais remis à zéro. */
export const TRIAL = { articles: 1, images: 1, analyses: 3 };

/** Les images dans le texte d'un article sont réservées au forfait Complet ; l'Essentiel n'a que l'image à la une. */
export const canUseInlineImages = (plan: string | null | undefined) => plan === "image";

export const INLINE_IMAGES_LOCKED = "Les images dans le texte sont réservées au forfait Complet (45 €). Le forfait Essentiel inclut l'image à la une de chaque article.";

/** Les textes pour les réseaux sociaux sont réservés au forfait Complet. */
export const canUseSocial = canUseInlineImages;

export const SOCIAL_LOCKED = "Les textes pour les réseaux sociaux sont réservés au forfait Complet (45 €).";
