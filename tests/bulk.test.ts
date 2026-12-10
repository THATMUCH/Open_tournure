import { describe, expect, it } from "vitest";
import { applyTemplate, dryRun, estimateUsd, reviewRows, rowsFromList, rowsFromTable } from "../lib/bulk";

describe("bulk rows", () => {
  it("validates a CSV, highlights a missing keyword and caps the batch at 100", () => {
    const csv = ["keyword,title,length,publish_date", "matcha,Guide,1200,2026-12-12", ",Missing,800,tomorrow", ...Array.from({ length: 101 }, (_, i) => `kw ${i},T,1000,2026-12-12`)].join("\n");
    const rows = rowsFromTable(csv);
    expect(rows[1].errors).toContain("keyword");
    expect(rows[1].errors).toContain("publish_date");
    const review = reviewRows(rows);
    expect(review.overflow).toBe(true);
    expect(review.rows).toHaveLength(100);
    expect(review.ready).toBe(false);
  });

  it("applies a template and previews only the first two rows", () => {
    const rows = rowsFromList("matcha\ntea\ncoffee");
    const preview = dryRun(rows, { title: "{{keyword}} guide", outline: "Intro about {{keyword}}" });
    expect(preview).toHaveLength(2);
    expect(preview[0].title).toBe("matcha guide");
    expect(preview[1].outline).toContain("tea");
    expect(estimateUsd(10)).toBeGreaterThan(0);
  });
});
