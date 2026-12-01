import { describe, expect, it } from "vitest";
import { colorsFromCss } from "../lib/brand-colors";

describe("colorsFromCss", () => {
  it("garde les teintes vives les plus utilisées et ignore blanc, noir et gris", () => {
    const css = ".a{color:#fff;background:#000} .b{color:#333} .c{color:#4C2A9A} .d{border-color:#4c2a9a} .e{color:#2dd4bf}";
    expect(colorsFromCss(css)).toEqual(["#4C2A9A", "#2DD4BF"]);
  });

  it("donne la priorité aux variables de marque et à la balise theme-color", () => {
    const css = ":root{--primary:#e11d48} .x{color:#2563eb} .y{color:#2563eb}";
    expect(colorsFromCss(css, "#f59e0b")).toEqual(["#F59E0B", "#E11D48", "#2563EB"]);
  });

  it("normalise les couleurs à trois chiffres et respecte la limite", () => {
    expect(colorsFromCss(".a{color:#f00} .b{color:#0f0} .c{color:#00f}", null, 2)).toHaveLength(2);
    expect(colorsFromCss(".a{color:#f00}")).toEqual(["#FF0000"]);
  });
});

describe("couleurs par défaut des frameworks", () => {
  it("écarte les couleurs de Bootstrap", () => {
    expect(colorsFromCss(".a{color:#0d6efd} .b{color:#dc3545} .c{color:#4c2a9a}")).toEqual(["#4C2A9A"]);
  });
});
