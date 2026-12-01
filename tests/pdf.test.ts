import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { toPdf } from "../lib/pdf";
import type { Article } from "../lib/types";

const article = (content_md: string) => ({ title: "Tester son site : méthode « simple »", content_md }) as Article;

describe("toPdf", () => {
  it("produit un PDF lisible avec le titre dans ses métadonnées", async () => {
    const bytes = await toPdf(article("## Titre\n\nUn paragraphe avec **gras**, *italique* et un [lien](https://exemple.fr).\n\n- a\n- b\n\n1. un\n2. deux\n\n> citation"));
    expect(Buffer.from(bytes.slice(0, 5)).toString()).toBe("%PDF-");
    const doc = await PDFDocument.load(bytes);
    expect(doc.getTitle()).toBe("Tester son site : méthode « simple »");
    expect(doc.getPageCount()).toBe(1);
  });

  it("passe à la page suivante quand le texte déborde", async () => {
    const doc = await PDFDocument.load(await toPdf(article(Array.from({ length: 60 }, () => "Un paragraphe de remplissage assez long pour occuper plusieurs lignes de la page. ".repeat(4)).join("\n\n"))));
    expect(doc.getPageCount()).toBeGreaterThan(1);
  });

  it("ne plante pas sur des caractères hors du jeu de polices (émojis, espaces fines)", async () => {
    const bytes = await toPdf(article("Bravo 😀 à l’équipe ! Prix : 10 € — œuvre, 日本語."));
    expect(bytes.length).toBeGreaterThan(500);
  });

  it("accepte un article vide", async () => {
    expect((await PDFDocument.load(await toPdf(article("")))).getPageCount()).toBe(1);
  });
});
