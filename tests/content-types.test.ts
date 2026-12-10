import { describe, expect, it } from "vitest";
import { contentTypePrompt, contentTypeTemplate, contentTypes, suggestContentType } from "../lib/content-types";

describe("content types", () => {
  it("offers at least six types with a French and an English outline", () => {
    expect(contentTypes.length).toBeGreaterThanOrEqual(6);
    for (const type of contentTypes) {
      const fr = contentTypeTemplate(type, "fr");
      const en = contentTypeTemplate(type, "en");
      expect(fr.outline.length).toBeGreaterThan(0);
      expect(en.outline[0].text).not.toBe(fr.outline[0].text);
      expect(contentTypePrompt(type, "fr")).toContain(type);
      expect(contentTypePrompt(type, "en")).toContain("Content type");
    }
  });

  it("preselects a type from ranking titles and falls back to a blog post", () => {
    expect(suggestContentType(["Matcha vs tea: a comparison"])).toBe("comparison");
    expect(suggestContentType(["How to whisk matcha"])).toBe("howto");
    expect(suggestContentType(["A quiet note"])).toBe("blog");
  });
});
