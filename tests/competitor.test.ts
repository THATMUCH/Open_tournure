import { describe, expect, it, vi } from "vitest";
import { extractHeadings, isContentUrl, parseSitemap, slugTitle } from "../lib/competitor";

describe("plan du site", () => {
  it("lit les pages d'un plan simple et décode les &amp;", () => {
    const xml = `<?xml version="1.0"?><urlset><url><loc>https://a.fr/blog/creer-son-podcast</loc></url><url><loc> https://a.fr/p?x=1&amp;y=2 </loc></url></urlset>`;
    expect(parseSitemap(xml)).toEqual({ urls: ["https://a.fr/blog/creer-son-podcast", "https://a.fr/p?x=1&y=2"], sitemaps: [] });
  });

  it("distingue un index de plans d'un plan de pages", () => {
    const xml = `<sitemapindex><sitemap><loc>https://a.fr/post-sitemap.xml</loc></sitemap><sitemap><loc>https://a.fr/page-sitemap.xml</loc></sitemap></sitemapindex>`;
    expect(parseSitemap(xml)).toEqual({ urls: [], sitemaps: ["https://a.fr/post-sitemap.xml", "https://a.fr/page-sitemap.xml"] });
  });
});

describe("pages de contenu", () => {
  it("garde les articles et écarte l'accueil, les images et les pages courtes", () => {
    expect(isContentUrl("https://a.fr/blog/creer-son-podcast")).toBe(true);
    expect(isContentUrl("https://a.fr/le-guide-complet-du-podcast-en-entreprise")).toBe(true);
    expect(isContentUrl("https://a.fr/")).toBe(false);
    expect(isContentUrl("https://a.fr/contact")).toBe(false);
    expect(isContentUrl("https://a.fr/blog/photo-de-une.jpg")).toBe(false);
    expect(isContentUrl("pas une adresse")).toBe(false);
  });

  it("tire un titre de l'adresse, sans identifiant numérique ni extension", () => {
    expect(slugTitle("https://a.fr/blog/creer-son-podcast-pas-a-pas")).toBe("creer son podcast pas a pas");
    expect(slugTitle("https://a.fr/actu/1517257-big-data-comparatif.html")).toBe("big data comparatif");
    expect(slugTitle("https://a.fr/blog/12345")).toBeNull();
    expect(slugTitle("https://a.fr/contact")).toBeNull();
  });
});

describe("titres et intertitres", () => {
  it("extrait le titre, les H1, les H2 et la description", () => {
    const html = `<html><head><title> Mon  titre </title><meta name="description" content="Résumé de la page"></head><body><h1>Titre H1</h1><p>x</p><h2>Premier <em>point</em></h2><h2>Second point</h2></body></html>`;
    expect(extractHeadings(html)).toEqual({ title: "Mon titre", h1: ["Titre H1"], h2: ["Premier point", "Second point"], description: "Résumé de la page" });
  });

  it("reste utilisable sur une page tronquée ou sans titres", () => {
    expect(extractHeadings("<html><body><p>rien").h2).toEqual([]);
    expect(extractHeadings("<h2>Coupé en plein titre").h2).toEqual(["Coupé en plein titre"]);
  });
});

describe("proposeOpportunities", () => {
  it("retire les doublons, les mots-clés déjà couverts et les valeurs invalides", async () => {
    const { proposeOpportunities } = await import("../lib/opportunities");
    const profile = { name: "P", site_url: null, tones: [], address: "vous", words_preferred: [], words_avoided: [], instructions: null, sector: null, audience: null, offers: [], usp: null, competitors: [], keywords: [], default_length: 1500, seo_rules: { single_h1: true, h2_every_300: true, faq: true, toc: false }, priority_pages: [], sources: [], examples: [], author: {} };
    const ai = {
      completeJson: vi.fn(async () => ({
        opportunities: [
          { keyword: "créer un podcast gratuit", intent: "informer", reason: "R1", source: "suggestion", competitor: "" },
          { keyword: "Créer un Podcast Gratuit", intent: "informer", reason: "doublon", source: "suggestion", competitor: "" },
          { keyword: "podcast entreprise", intent: "informer", reason: "déjà couvert", source: "concurrent", competitor: "a.fr" },
          { keyword: "ab", intent: "informer", reason: "trop court", source: "suggestion", competitor: "" },
          { keyword: "lever des fonds en 2026", intent: "bizarre", reason: "R2", source: "concurrent", competitor: "example.com" },
        ],
      })),
    };
    const out = await proposeOpportunities({ ai: ai as never, profile: profile as never, competitors: [], suggestions: [], covered: ["Podcast Entreprise"], positioned: [] });
    expect(out.map((o) => o.keyword)).toEqual(["créer un podcast gratuit", "lever des fonds en 2026"]);
    expect(out[1]).toMatchObject({ intent: "informer", source: "concurrent", competitor: "example.com" });
    expect(out[0].competitor).toBe("");
  });

  it("choisit des mots de départ courts et sans doublon", async () => {
    const { suggestionSeeds } = await import("../lib/opportunities");
    expect(suggestionSeeds({ keywords: ["podcast", "podcast", "x"], offers: ["création de podcast"], sector: "" })).toEqual(["podcast", "création de podcast"]);
  });
});
