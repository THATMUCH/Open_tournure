import { describe, expect, it } from "vitest";
import { demoPages, parseSitemap, placeLink, rankPages, sanitizeInternalLinks, suggestLinks } from "../lib/internal-links";

const xml = `<?xml version="1.0"?><urlset>
  <url><loc>https://example.com/a</loc></url>
  <url><loc>https://example.com/a/</loc></url>
  <url><loc>https://example.com/photo.jpg</loc></url>
  <url><loc>https://example.com/b</loc></url>
</urlset>`;

describe("internal links", () => {
  it("parses a sitemap and ranks pages without embeddings, in French and English", () => {
    expect(parseSitemap(xml)).toEqual(["https://example.com/a", "https://example.com/b"]);
    for (const language of ["fr", "en"] as const) {
      const pages = demoPages("https://www.example.com", language);
      const ranked = rankPages(language === "en" ? "editorial method" : "méthode éditoriale", pages, language);
      expect(ranked[0].score).toBeGreaterThan(0);
      expect(ranked[0].page.url).toContain("example.com");
    }
  });

  it("suggests only indexed URLs and drops invented same-site links", () => {
    const pages = demoPages("https://marque.example", "fr");
    const draft = "La méthode éditoriale demande une relecture.\n\nVoir aussi [inventé](https://marque.example/page-inventee) et [ailleurs](https://other.example/ok).";
    const suggestions = suggestLinks(draft, pages, "méthode éditoriale", "fr");
    expect(suggestions.length).toBeGreaterThanOrEqual(3);
    expect(suggestions.length).toBeLessThanOrEqual(8);
    expect(suggestions.every((s) => pages.some((p) => p.url === s.url))).toBe(true);
    const clean = sanitizeInternalLinks(draft, pages.map((p) => p.url), "https://marque.example");
    expect(clean.removed).toEqual(["https://marque.example/page-inventee"]);
    expect(clean.markdown).toContain("https://other.example/ok");
    expect(clean.markdown).not.toContain("page-inventee");
    const placed = placeLink("La méthode éditoriale demande une relecture.", suggestions[0]);
    expect(placed).toContain(suggestions[0].url);
  });
});
