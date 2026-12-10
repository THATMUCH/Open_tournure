import { describe, expect, it, beforeEach } from "vitest";
import { briefPromptBlock, clearSerpMemoryCache, loadSerpBrief, parseSerpPayload, serpCacheKey, serpConfig, suggestedLength } from "../lib/serp";
import { demoBrief } from "../lib/serp-fixtures";
import { extractHeadings } from "../lib/html-outline";

describe("SERP brief", () => {
  beforeEach(() => clearSerpMemoryCache());

  it("stays unconfigured without a provider, and uses fixtures in demo mode", async () => {
    const plain = await loadSerpBrief({ keyword: "thé matcha", language: "fr", env: {} });
    expect(plain.notice).toBe("unconfigured");
    expect(plain.results).toHaveLength(0);
    expect(briefPromptBlock(plain)).toBe("");

    const demo = await loadSerpBrief({ keyword: "thé matcha", language: "fr", env: { AI_DEMO_MODE: "1" } });
    expect(demo.notice).toBe("demo");
    expect(demo.source).toBe("demo");
    expect(demo.results.length).toBeGreaterThan(0);
    expect(demo.paa.length).toBeGreaterThan(0);
    expect(demo.results[0].headings.some((h) => h.level === 2)).toBe(true);
    expect(briefPromptBlock(demo)).toContain("Résultats réels");

    const again = await loadSerpBrief({ keyword: "thé matcha", language: "fr", env: { AI_DEMO_MODE: "1" } });
    expect(again.cached).toBe(true);
  });

  it("builds an English demo brief and a stable cache key", () => {
    const brief = demoBrief("matcha benefits", "en", "us");
    expect(brief.language).toBe("en");
    expect(briefPromptBlock(brief)).toContain("People Also Ask");
    expect(serpCacheKey("Matcha", "en", "us")).toBe(serpCacheKey("matcha", "en", "us"));
    expect(serpCacheKey("Matcha", "fr", "us")).not.toBe(serpCacheKey("matcha", "en", "us"));
  });

  it("reads the provider only when a key is present", () => {
    expect(serpConfig({ SERP_PROVIDER: "serper" }).provider).toBeNull();
    expect(serpConfig({ SERP_PROVIDER: "serpapi", SERP_API_KEY: "k" }).provider).toBe("serpapi");
    expect(serpConfig({ SERP_PROVIDER: "nope", SERP_API_KEY: "k" }).provider).toBeNull();
  });

  it("parses Serper, SerpAPI and DataForSEO payloads", () => {
    const serper = parseSerpPayload("serper", "matcha", "en", "us", {
      organic: [{ title: "Guide", link: "https://example.com/a", snippet: "A" }],
      peopleAlsoAsk: [{ question: "How much?" }],
      relatedSearches: [{ query: "matcha tea" }],
    });
    expect(serper.results[0].url).toBe("https://example.com/a");
    expect(serper.paa).toEqual(["How much?"]);
    expect(serper.related).toEqual(["matcha tea"]);

    const api = parseSerpPayload("serpapi", "matcha", "fr", "fr", {
      organic_results: [{ title: "Guide", link: "https://example.com/b" }],
      related_questions: [{ question: "Pourquoi ?" }],
    });
    expect(api.results).toHaveLength(1);
    expect(api.paa).toEqual(["Pourquoi ?"]);

    const dfs = parseSerpPayload("dataforseo", "matcha", "fr", "fr", {
      tasks: [{ result: [{ items: [
        { type: "organic", title: "Page", url: "https://example.com/c", description: "D" },
        { type: "people_also_ask", items: [{ title: "Quel prix ?" }] },
      ] }] }],
    });
    expect(dfs.results[0].title).toBe("Page");
    expect(dfs.paa).toContain("Quel prix ?");
  });

  it("suggests a length from competitor word counts and extracts headings", () => {
    expect(suggestedLength([
      { position: 1, title: "a", url: "https://a.example", snippet: "", wordCount: 900, headings: [] },
      { position: 2, title: "b", url: "https://b.example", snippet: "", wordCount: 1500, headings: [] },
      { position: 3, title: "c", url: "https://c.example", snippet: "", wordCount: 2100, headings: [] },
    ])).toBe(1500);
    const headings = extractHeadings("<h2>Intro</h2><p>x</p><h3>Detail</h3><h2>FAQ</h2>");
    expect(headings).toEqual([{ level: 2, text: "Intro" }, { level: 3, text: "Detail" }, { level: 2, text: "FAQ" }]);
  });

  it("calls the configured provider through an injected fetch", async () => {
    const brief = await loadSerpBrief({
      keyword: "matcha",
      language: "en",
      country: "us",
      env: { SERP_PROVIDER: "serper", SERP_API_KEY: "secret", SERP_COUNTRY: "us" },
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({ organic: [{ title: "Live", link: "https://example.com/live", snippet: "s" }], peopleAlsoAsk: [] }),
      }),
    });
    expect(brief.notice).toBe("live");
    expect(brief.results[0].title).toBe("Live");
  });
});
