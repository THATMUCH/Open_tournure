import { describe, expect, it } from "vitest";
import { brandFacts, demoFacts, factCheck, factPromptBlock, mergeFacts, sourcesSection } from "../lib/facts";

describe("sourced facts", () => {
  it("keeps brand facts ahead of web facts in French and English", () => {
    for (const language of ["fr", "en"] as const) {
      const brand = brandFacts([{ title: "Guide", text: "The brand sells a 12 month review.", url: "https://brand.example/guide" }]);
      const web = demoFacts("matcha", language);
      const merged = mergeFacts(brand, web);
      expect(merged[0].origin).toBe("brand");
      expect(merged[0].status).toBe("approved");
      expect(merged.filter((f) => f.origin === "web").every((f) => f.status === "pending")).toBe(true);
      expect(factPromptBlock(merged.map((f) => ({ ...f, status: "approved" })), language)).toContain(language === "en" ? "Brand facts" : "marque");
      expect(sourcesSection(merged.map((f, i) => ({ ...f, status: i === 0 ? "approved" : f.status })), language)).toContain("https://brand.example/guide");
    }
  });

  it("flags an unsourced number and an old year", () => {
    const flags = factCheck("About 40% of teams skip the review. A 2014 study is still quoted.", [], 5);
    expect(flags.map((f) => f.reason)).toEqual(["unsupported", "old"]);
    const cited = factCheck("About 40% of teams skip the review ([source](https://example.com/a)).", [], 5);
    expect(cited.find((f) => f.reason === "unsupported")).toBeUndefined();
  });
});
