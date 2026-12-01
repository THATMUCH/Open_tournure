import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/safe-redirect";

const origin = "https://app.example";

describe("safeNext", () => {
  it("garde un chemin interne, avec sa requête", () => {
    expect(safeNext("/articles", origin)).toBe("/articles");
    expect(safeNext("/articles?x=1#a", origin)).toBe("/articles?x=1#a");
  });

  it.each(["//evil.com", "/\\evil.com", "/\\tevil.com", "https://evil.com", "javascript:alert(1)", "evil.com", "", null])(
    "refuse %j",
    (next) => expect(safeNext(next as string | null, origin)).toBeNull(),
  );
});
