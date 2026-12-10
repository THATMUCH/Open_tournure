import { describe, expect, it } from "vitest";
import { geoPromptBlock, geoReport } from "../lib/geo";

const weak = "Hello.\n\n## Next\n\nSome text.";

const strongFr = `Le matcha est une poudre de thé vert. Cette réponse courte dit quoi faire, pour qui, et avec quel résultat attendu sur une page déjà longue.\n\n## Comment le préparer ?\n\n- Eau à 80 degrés\n- 2 g de poudre ([source](https://example.com/matcha))\n\n## Questions fréquentes\n\n### Quelle dose ?\n\n2 grammes.\n\nAuteur : Camille Martin.`;

const strongEn = `Matcha is a powdered green tea. This short answer says what to do, who it is for, and which result to expect on a page that is already long enough.\n\n## How do you prepare it?\n\n- Water at 80 degrees\n- 2 g of powder ([source](https://example.com/matcha))\n\n## Frequently asked questions\n\n### What dose?\n\n2 grams.\n\nAuthor: Camille Martin.`;

describe("GEO score", () => {
  it("scores a weak page below a structured French page", () => {
    const low = geoReport(weak, "fr", { keyword: "matcha", author: "Camille Martin" });
    const high = geoReport(strongFr, "fr", { keyword: "matcha", author: "Camille Martin" });
    expect(low.proxy).toBe(true);
    expect(high.score).toBeGreaterThan(low.score);
    expect(high.checks.find((c) => c.id === "faq")?.pass).toBe(true);
    expect(high.checks.every((c) => c.pass)).toBe(true);
  });

  it("scores a structured English page and exposes a prompt option", () => {
    const high = geoReport(strongEn, "en", { keyword: "matcha", author: "Camille Martin" });
    expect(high.score).toBe(100);
    expect(geoPromptBlock("en")).toMatch(/AI answers/);
    expect(geoPromptBlock("fr")).toMatch(/réponses IA/);
  });
});
