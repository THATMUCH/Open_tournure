import { describe, expect, it } from "vitest";
import { renderMarkdown, safeHref } from "@/lib/markdown";
import { markdownToPortableText } from "@/lib/portable-text";

describe("renderMarkdown", () => {
  it("rend le Markdown courant", () => {
    const html = renderMarkdown("# Titre\n\nUn **gras** et [un lien](https://ex.com/a?b=1&c=2).");
    expect(html).toContain("<h1>Titre</h1>");
    expect(html).toContain("<strong>gras</strong>");
    expect(html).toContain('href="https://ex.com/a?b=1&amp;c=2"');
  });

  it.each([
    "[x](javascript:alert(1))", "[x](JaVaScRiPt:alert(1))", "[x](  javascript:alert(1))", "[x](data:text/html;base64,AAAA)",
    "[x](vbscript:msgbox)", "![i](javascript:alert(1))",
  ])("neutralise %s", (md) => {
    const html = renderMarkdown(md);
    expect(html).not.toMatch(/<a |<img |href=|src=/i);
  });

  it("n'accepte pas de HTML brut", () => {
    for (const md of ["<script>alert(1)</script>", "texte <img src=x onerror=alert(1)> suite", '<a href="javascript:alert(1)">x</a>']) {
      const html = renderMarkdown(md);
      expect(html).not.toMatch(/<script|<img|<a /i);
    }
  });

  it("échappe les guillemets d'un attribut", () => {
    const html = renderMarkdown('![a"onerror=alert(1)](https://ex.com/a.png)');
    expect(html).not.toContain('"onerror');
  });
});

describe("safeHref", () => {
  it("accepte http, https, mailto, tel et les chemins relatifs", () => {
    for (const h of ["https://a.fr", "http://a.fr", "mailto:a@b.fr", "tel:+33123456789", "/page", "#ancre"]) expect(safeHref(h)).toBe(h);
  });
  it("refuse les autres schémas, même déguisés", () => {
    for (const h of ["javascript:x", "JAVASCRIPT:x", "java\tscript:x", "data:text/html,x", "vbscript:x"]) expect(safeHref(h)).toBeNull();
  });
  it("refuse mailto pour une image", () => expect(safeHref("mailto:a@b.fr", { mail: false })).toBeNull());
});

describe("markdownToPortableText", () => {
  it("garde le texte d'un lien dangereux sans le lien", () => {
    const blocks = markdownToPortableText("Voir [ici](javascript:void0) et [là](https://ex.com).");
    expect(blocks.flatMap((b) => b.markDefs).map((m) => m.href)).toEqual(["https://ex.com"]);
    expect(blocks[0].children.map((c) => c.text).join("")).toBe("Voir ici et là.");
  });
});
