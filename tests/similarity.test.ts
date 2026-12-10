import { describe, expect, it } from "vitest";
import { closeTopics, originality, sharedQueries } from "../lib/similarity";

describe("cannibalisation and originality", () => {
  it("warns when a topic is close to an existing page, in French and English", () => {
    const pages = [
      { title: "Bienfaits du thé matcha", keyword: "thé matcha bienfaits", href: "/articles/a" },
      { title: "Matcha benefits for focus", keyword: "matcha benefits", href: "/articles/b" },
    ];
    expect(closeTopics("thé matcha bienfaits", pages)[0]?.href).toBe("/articles/a");
    expect(closeTopics("matcha benefits focus", pages)[0]?.href).toBe("/articles/b");
    expect(closeTopics("comptabilité d'une boulangerie", pages)).toEqual([]);
  });

  it("flags a copied passage and two URLs on the same query", () => {
    const text = "whisk the matcha with hot water until the surface is smooth and even";
    const flags = originality(`## Method\n\n${text} for a small bowl today.`, [{ url: "https://example.com/a", text }]);
    expect(flags[0]?.source).toBe("https://example.com/a");
    expect(originality("A completely different sentence about bread and ovens in town.", [{ url: "https://example.com/a", text }])).toEqual([]);
    expect(sharedQueries([
      { query: "matcha", url: "https://site.example/a" },
      { query: "matcha", url: "https://site.example/b" },
      { query: "tea", url: "https://site.example/a" },
    ])).toEqual([{ query: "matcha", urls: ["https://site.example/a", "https://site.example/b"] }]);
  });
});
