import { describe, expect, it } from "vitest";
import { classifyPage, demoRefreshStats, rankRefresh, refreshDiff } from "../lib/refresh";

describe("content refresh", () => {
  it("ranks decaying pages and striking-distance queries", () => {
    const ranked = rankRefresh(demoRefreshStats());
    expect(ranked.map((item) => item.url)).toEqual([
      "https://example.com/guides/matcha",
      "https://example.com/services",
    ]);
    expect(ranked[0].reasons).toContain("decay");
    expect(ranked[0].reasons).toContain("striking");
    const steady = classifyPage({ url: "https://example.com/ok", title: "Ok", clicks: 10, previousClicks: 10, impressions: 10, position: 3, query: "ok" });
    expect(steady.reasons).toEqual([]);
  });

  it("returns a diff and does not change the source text", () => {
    const markdown = "Le matcha se prépare à l'eau chaude.";
    const [change] = refreshDiff(markdown, ["Questions fréquentes"]);
    expect(change.before).toContain("matcha");
    expect(change.after).toContain("## Questions fréquentes");
    expect(markdown).not.toContain("##");
  });
});
