import { describe, expect, it } from "vitest";
import { SITE_CONFLICT_MESSAGE, profileLimitReached, siteConflict } from "../lib/api";

describe("erreurs de la base sur les profils", () => {
  it("reconnaît un site déjà utilisé par un autre compte", () => {
    expect(siteConflict({ message: "SITE_DEJA_UTILISE" })).toBe(true);
    expect(siteConflict({ message: 'duplicate key value violates unique constraint "x"' })).toBe(false);
  });

  it("reconnaît la limite de profils", () => {
    expect(profileLimitReached({ message: "PROFILS_LIMITE" })).toBe(true);
    expect(profileLimitReached({ message: "SITE_DEJA_UTILISE" })).toBe(false);
  });

  it("explique quoi faire sans dévoiler le moindre élément du propriétaire", () => {
    expect(SITE_CONFLICT_MESSAGE).toContain("invit");
    expect(SITE_CONFLICT_MESSAGE).not.toMatch(/@|\*\*\*/);
  });
});
