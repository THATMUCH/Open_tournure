import { describe, expect, it } from "vitest";
import { extractPage } from "@/lib/html-text";

describe("extractPage", () => {
  it("extrait le titre, le texte et les liens", () => {
    const p = extractPage(`<html><head><title> Ma  page </title></head><body>
      <h1>Bonjour</h1><p>Un &amp; deux&nbsp;trois &rsquo;</p><a href="/a">A</a><a href='/b'>B</a><a href="#haut">haut</a></body></html>`);
    expect(p.title).toBe("Ma page");
    expect(p.text).toContain("Bonjour");
    expect(p.text).toContain("Un & deux trois ’");
    expect(p.links).toEqual(["/a", "/b"]);
  });

  it("ignore menus, scripts, styles et formulaires", () => {
    const p = extractPage("<nav>Menu</nav><script>var x='secret'</script><style>.a{}</style><form>Formulaire</form><p>Contenu</p><footer>Pied</footer>");
    expect(p.text).toBe("Contenu");
  });

  it("préfère le contenu de <main> ou <article>", () => {
    const p = extractPage("<div>Bandeau</div><main><p>Le vrai texte</p></main><div>Autre</div>");
    expect(p.text).toBe("Le vrai texte");
  });

  it("sépare les blocs par des lignes et supprime les lignes vides en trop", () => {
    expect(extractPage("<p>Un</p><p>Deux</p><br><br><br><p>Trois</p>").text).toBe("Un\nDeux\n\nTrois");
  });

  it("supporte un HTML mal formé", () => {
    const p = extractPage("<div><p>Texte<b>gras</div></span>fin");
    expect(p.text).toContain("Textegras");
    expect(p.text).toContain("fin");
  });

  // Entrées hostiles : l'ancien code (expressions régulières) devenait quadratique, celui-ci reste linéaire
  it.each([
    ["balises <script> jamais fermées", "<script ".repeat(180_000)],
    ["balises ouvertes sans fin", "<div>".repeat(300_000)],
    ["imbrication profonde", "<div><span>".repeat(100_000)],
    ["lignes de blancs", "\n \t".repeat(400_000)],
    ["fermetures sans ouverture après une longue imbrication", "<div>".repeat(19_000) + "</x>".repeat(300_000)],
    ["fermetures alternées", "<b><i>".repeat(9_000) + "</b></i>".repeat(150_000)],
    ["attribut jamais fermé", `<a href="${"x".repeat(1_000_000)}`],
  ])("reste rapide sur %s", (_label, html) => {
    const start = performance.now();
    extractPage(html);
    expect(performance.now() - start).toBeLessThan(1500);
  });
});
