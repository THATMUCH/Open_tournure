import { describe, expect, it } from "vitest";
import { analyse, keywordOccurrences, readability, wordsOf } from "../lib/seo";

describe("keywordOccurrences", () => {
  it("reconnaît le mot-clé avec des mots outils intercalés", () => {
    expect(keywordOccurrences("Le thé matcha et ses bienfaits intéressent beaucoup.", "thé matcha bienfaits")).toBe(1);
  });

  it("ignore accents, majuscules et pluriel", () => {
    expect(keywordOccurrences("THE MATCHA : un bienfait.", "thé matcha bienfaits")).toBe(1);
    expect(keywordOccurrences("Des boutiques en ligne.", "boutique en ligne")).toBe(1);
  });

  it("compte chaque apparition, sans chevauchement", () => {
    const text = "Préparer un thé vert est simple. Pour préparer un thé vert, chauffez l'eau.";
    expect(keywordOccurrences(text, "préparer thé vert")).toBe(2);
  });

  it("ne confond pas avec des mots éloignés ou incomplets", () => {
    expect(keywordOccurrences("Le thé est bon. Plus loin, on parle de matcha et d'autres sujets sans rapport avec la boisson.", "thé matcha bienfaits")).toBe(0);
    expect(keywordOccurrences("", "thé")).toBe(0);
    expect(keywordOccurrences("du texte", "")).toBe(0);
  });

  it("garde les formes courtes ou en s", () => {
    expect(wordsOf("Les bienfaits du thé, c'est vrai")).toEqual(["les", "bienfait", "du", "the", "c", "est", "vrai"]);
  });
});

describe("english content language", () => {
  it("uses Flesch reading ease and English stop words", () => {
    const text = "The quick brown fox jumps over the lazy dog. Simple words keep this easy to read.";
    expect(readability(text, "en")).not.toBe(readability(text, "fr"));
    expect(keywordOccurrences("The matcha tea and its benefits matter.", "matcha tea benefits", "en")).toBe(1);
    const report = analyse({
      markdown: "In today's world matcha tea is popular. ".repeat(5),
      keyword: "matcha tea",
      targetLength: 800,
      metaTitle: "",
      metaDescription: "",
      language: "en",
      locale: "en",
    });
    expect(report.alerts.some((a) => a.message.includes("too generic"))).toBe(true);
    expect(["Easy to read", "Fairly easy", "A bit dense", "Difficult"]).toContain(report.readabilityLabel);
  });
});

describe("analyse", () => {
  const base = { targetLength: 800, metaTitle: "", metaDescription: "" };

  it("trouve le mot-clé dans l'introduction et calcule sa densité", () => {
    const md = "Le thé matcha et ses bienfaits intriguent. " + "Un texte sans le mot-clé. ".repeat(40);
    const r = analyse({ ...base, markdown: md, keyword: "thé matcha bienfaits" });
    expect(r.keywordInIntro).toBe(true);
    expect(r.density).toBeGreaterThan(0);
  });

  it("signale l'absence du mot-clé dans l'introduction", () => {
    const r = analyse({ ...base, markdown: "Un texte sans rapport. ".repeat(40), keyword: "thé matcha" });
    expect(r.keywordInIntro).toBe(false);
    expect(r.density).toBe(0);
  });
});

import { longDate, typographicApostrophes } from "../lib/format";

describe("typographie", () => {
  it("remplace l'apostrophe droite entre deux lettres, pas ailleurs", () => {
    expect(typographicApostrophes("l'article d'aujourd'hui, 'cité'")).toBe("l’article d’aujourd’hui, 'cité'");
  });

  it("écrit « 1er » pour le premier du mois", () => {
    expect(longDate(new Date(2026, 10, 1))).toBe("1er novembre");
    expect(longDate(new Date(2026, 10, 2))).toBe("2 novembre");
  });
});
