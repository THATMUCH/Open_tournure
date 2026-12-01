import { describe, expect, it } from "vitest";
import { LINK_PLACEHOLDER, NETWORKS, normalizePosts, socialPrompt } from "../lib/social";
import { SOCIAL_LOCKED, canUseSocial } from "../lib/plans";

describe("normalizePosts", () => {
  it("garde un texte par réseau demandé et ignore les autres", () => {
    const out = normalizePosts([
      { network: "linkedin", content: "  Texte LinkedIn  " },
      { network: "linkedin", content: "doublon" },
      { network: "instagram", content: "Pas demandé" },
      { network: "x", content: "Court" },
      { network: "facebook", content: "   " },
    ], ["linkedin", "x", "facebook"]);
    expect(out).toEqual([{ network: "linkedin", content: "Texte LinkedIn" }, { network: "x", content: "Court" }]);
  });

  it("ramène un texte trop long à la limite du réseau, à la dernière phrase entière", () => {
    const long = `${"Une phrase complète. ".repeat(20)}Et une fin qui dépasse largement la limite de deux cent quatre-vingts caractères sans jamais s'arrêter proprement`;
    const [x] = normalizePosts([{ network: "x", content: long }], ["x"]);
    expect(x.content.length).toBeLessThanOrEqual(NETWORKS.x.max);
    expect(x.content.endsWith(".")).toBe(true);
  });

  it("coupe au dernier mot, avec des points de suspension, quand il n'y a pas de phrase", () => {
    const [x] = normalizePosts([{ network: "x", content: "mot ".repeat(100) }], ["x"]);
    expect(x.content.length).toBeLessThanOrEqual(NETWORKS.x.max);
    expect(x.content.endsWith("…")).toBe(true);
  });
});

describe("socialPrompt", () => {
  const profile = { name: "Marque", site_url: null, tones: ["Expert"], address: "vous", words_preferred: [], words_avoided: [], instructions: null, sector: null, audience: null, offers: [], usp: null, competitors: [], keywords: [], default_length: 1500, seo_rules: { single_h1: true, h2_every_300: true, faq: true, toc: false }, priority_pages: [], sources: [], examples: [], author: {}, image_style: {} };
  const article = { title: "Titre", keyword: "mot", content_md: "Texte", meta_description: null };

  it("utilise l'adresse de l'article en ligne, sinon un repère à remplacer", () => {
    expect(socialPrompt(profile as never, { ...article, published_url: "https://a.fr/t" }, ["linkedin"]).system).toContain("https://a.fr/t");
    expect(socialPrompt(profile as never, { ...article, published_url: null }, ["linkedin"]).system).toContain(LINK_PLACEHOLDER);
  });

  it("décrit chaque réseau demandé, et la consigne du client", () => {
    const { user } = socialPrompt(profile as never, { ...article, published_url: null }, ["x", "instagram"], "plus direct");
    expect(user).toContain("- x :");
    expect(user).toContain("- instagram :");
    expect(user).not.toContain("- linkedin :");
    expect(user).toContain("plus direct");
  });
});

describe("forfait", () => {
  it("réserve les textes pour les réseaux sociaux au forfait Complet", () => {
    expect(canUseSocial("image")).toBe(true);
    expect(canUseSocial("essentiel")).toBe(false);
    expect(SOCIAL_LOCKED).toContain("Complet");
  });
});
