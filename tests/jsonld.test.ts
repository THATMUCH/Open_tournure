import { describe, expect, it } from "vitest";
import { buildJsonLd, extractFaq, jsonLdScript, validateJsonLd } from "../lib/jsonld";
import { detectSeoPlugin, seoPluginMeta } from "../lib/seo-plugins";

const fr = `Intro.

## Questions fréquentes

### Quelle dose ?
Deux grammes.

### Combien de temps ?
Cinq minutes.

## Comment préparer le matcha

- Chauffer l'eau
- Fouetter
`;

const en = `Intro.

## Frequently asked questions

### What dose?
Two grams.

### How long?
Five minutes.
`;

describe("structured data", () => {
  it("extracts a French and an English FAQ and validates the graph", () => {
    expect(extractFaq(fr).map((i) => i.question)).toEqual(["Quelle dose ?", "Combien de temps ?"]);
    expect(extractFaq(en)[0].answer).toBe("Two grams.");
    const data = buildJsonLd({ title: "Matcha", description: "Guide", language: "fr", markdown: fr, author: { name: "Camille" }, keyword: "matcha", url: "https://example.com/matcha" });
    expect(validateJsonLd(data)).toEqual([]);
    expect(JSON.stringify(data)).toContain("FAQPage");
    expect(JSON.stringify(data)).toContain("HowTo");
    expect(jsonLdScript(data)).toContain("application/ld+json");
    expect(validateJsonLd({ "@context": "https://evil.example", "@type": "Article" }).length).toBeGreaterThan(0);
  });

  it("detects Yoast, Rank Math and SEOPress and falls back when none is present", () => {
    expect(detectSeoPlugin(["wp/v2", "yoast/v1"])).toBe("yoast");
    expect(detectSeoPlugin(["rankmath/v1"])).toBe("rankmath");
    expect(detectSeoPlugin(["seopress/v1"])).toBe("seopress");
    expect(detectSeoPlugin(["wp/v2"])).toBeNull();
    expect(seoPluginMeta("yoast", { keyword: "matcha", title: "T", description: "D" })).toMatchObject({ yoast_wpseo_focuskw: "matcha" });
    expect(seoPluginMeta(null, { keyword: "matcha" })).toEqual({});
  });
});
