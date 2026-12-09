import { describe, expect, it } from "vitest";
import { scoreCoverage, termsFromBrief } from "../lib/coverage";
import { applyRewrite, suggestRewrites } from "../lib/optimise";
import { demoBrief } from "../lib/serp-fixtures";

const enArticle = `Getting started needs a clear baseline.

## A practical setup
Document one metric and review it each week.

## Frequently asked questions
Small teams can start without a dedicated tool.
`;

const frArticle = `Commencer demande une base claire.

## Mettre en place une methode
Notez un indicateur et relisez-le chaque semaine.

## Questions frequentes
Une petite equipe peut demarrer sans outil dedie.
`;

describe("term coverage", () => {
  it("extracts shared terms and scores a French draft", () => {
    const brief = demoBrief("stratégie éditoriale", "fr", "fr");
    const targets = termsFromBrief(brief, "fr");
    expect(targets.length).toBeGreaterThan(0);
    const report = scoreCoverage(frArticle, targets, "fr");
    expect(report.score).toBeGreaterThanOrEqual(0);
    expect(report.score).toBeLessThanOrEqual(100);
    expect(report.terms.some((t) => t.status === "missing" || t.status === "ok")).toBe(true);
  });

  it("extracts shared terms and scores an English draft", () => {
    const brief = demoBrief("content strategy", "en", "us");
    const targets = termsFromBrief(brief, "en");
    expect(targets.every((t) => t.min >= 1 && t.max > t.min)).toBe(true);
    const empty = scoreCoverage("Hello world without the topic.", targets, "en");
    const full = scoreCoverage(targets.map((t) => t.term).join(" "), targets, "en");
    expect(full.score).toBeGreaterThan(empty.score);
  });

  it("flags stuffing when terms are repeated far past the range", () => {
    const targets = [{ term: "matcha", min: 1, max: 2 }];
    const stuffed = scoreCoverage("matcha matcha matcha matcha matcha matcha", targets, "en");
    expect(stuffed.terms[0].status).toBe("over");
    expect(stuffed.stuffing).toBe(true);
  });

  it("proposes a diff and applies it only when asked, in both languages", () => {
    for (const [markdown, language] of [[enArticle, "en"], [frArticle, "fr"]] as const) {
      const terms = [{ term: language === "en" ? "baseline" : "indicateur", min: 2, max: 4, count: 0, status: "missing" as const }];
      const [suggestion] = suggestRewrites(markdown, terms, language);
      expect(suggestion.before).not.toBe(suggestion.after);
      expect(markdown).not.toContain(suggestion.after);
      const next = applyRewrite(markdown, suggestion);
      expect(next).toContain(terms[0].term);
      expect(next).not.toBe(markdown);
    }
  });
});
