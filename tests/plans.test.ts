import { describe, expect, it } from "vitest";
import { PLANS, canUseInlineImages } from "../lib/plans";

describe("forfaits", () => {
  it("réserve les images dans le texte au forfait Complet", () => {
    expect(canUseInlineImages("image")).toBe(true);
    expect(canUseInlineImages("essentiel")).toBe(false);
    expect(canUseInlineImages(undefined)).toBe(false);
    expect(canUseInlineImages(null)).toBe(false);
  });

  it("décrit l'Essentiel à 29 € avec la seule image à la une, et le Complet à 45 €", () => {
    expect(PLANS.essentiel.price).toBe(29);
    expect(PLANS.image.price).toBe(45);
    expect(PLANS.essentiel.features.join(" ")).toMatch(/image à la une/i);
    expect(PLANS.essentiel.features.join(" ")).not.toMatch(/dans le texte/i);
    expect(PLANS.image.features.join(" ")).toMatch(/dans le texte/i);
    expect(PLANS.image.features.join(" ")).toMatch(/réseaux sociaux/i);
    expect(PLANS.image.images).toBeGreaterThan(PLANS.essentiel.images);
  });
});
