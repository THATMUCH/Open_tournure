// @vitest-environment jsdom
import { Editor } from "@tiptap/core";
import { Markdown } from "@tiptap/markdown";
import Image from "@tiptap/extension-image";
import StarterKit from "@tiptap/starter-kit";
import { describe, expect, it } from "vitest";

function roundtrip(md: string) {
  const editor = new Editor({
    element: document.createElement("div"),
    extensions: [StarterKit.configure({ heading: { levels: [2, 3] } }), Image, Markdown],
    content: md,
    contentType: "markdown",
  });
  const out = editor.getMarkdown();
  editor.destroy();
  return out;
}

describe("éditeur visuel : aller-retour Markdown", () => {
  const sample = `## Pourquoi tester son site

Un paragraphe avec du **gras**, de l'*italique* et un [lien](https://exemple.fr/page).

![Compteur de vitesse](https://exemple.fr/img/vitesse.png)

### Les outils

- PageSpeed Insights
- GTmetrix

1. Collez l'adresse
2. Lisez le score

> Une citation.`;

  it("conserve titres, mise en forme, listes, liens et citations", () => {
    const out = roundtrip(sample);
    expect(out).toContain("## Pourquoi tester son site");
    expect(out).toContain("### Les outils");
    expect(out).toContain("**gras**");
    expect(out).toContain("[lien](https://exemple.fr/page)");
    expect(out).toMatch(/^- PageSpeed Insights$/m);
    expect(out).toMatch(/^1\. Collez l'adresse$/m);
    expect(out).toMatch(/^> Une citation\.$/m);
  });

  it("garde une image sur sa propre ligne, reconnue par les outils d'images de l'article", () => {
    const out = roundtrip(sample);
    expect(out.split("\n")).toContain("![Compteur de vitesse](https://exemple.fr/img/vitesse.png)");
  });

  it("ne change pas un texte déjà au bon format", () => {
    expect(roundtrip(sample).trim()).toBe(sample.trim());
  });
});
