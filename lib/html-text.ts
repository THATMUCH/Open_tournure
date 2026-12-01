import { Parser } from "htmlparser2";

/** Balises dont le contenu n'est pas du texte de la page (menus, scripts, formulaires…). */
const IGNORED = new Set(["script", "style", "noscript", "svg", "nav", "footer", "header", "form", "template"]);
const BLOCKS = new Set(["p", "h1", "h2", "h3", "h4", "h5", "h6", "li", "div", "section", "article", "tr", "blockquote", "ul", "ol", "table"]);
/** Plafond de texte conservé : la page est de toute façon tronquée ensuite. */
const BUFFER_LIMIT = 400_000;
/**
 * Plafond de « < » lus (ouvertures et fermetures de balises). L'analyseur tient la liste des balises ouvertes
 * et la parcourt à chaque fermeture : sur une page hostile (des centaines de milliers de <div> imbriqués,
 * ou de fermetures sans ouverture) le coût deviendrait quadratique. Une vraie page dépasse rarement
 * 20 000 chevrons, et on ne garde de toute façon que le début du texte.
 */
const MAX_MARKUP = 30_000;
const CHUNK = 16_384;

/** Espaces et lignes vides normalisés, en un seul passage (pas d'expression régulière à retour arrière). */
function tidy(raw: string) {
  const lines = raw.replace(/\u0000/g, "").replace(/ /g, " ").split("\n");
  const out: string[] = [];
  let blank = false;
  for (const l of lines) {
    const t = l.replace(/[ \t\r]+/g, " ").trim();
    if (!t) { blank = out.length > 0; continue; }
    if (blank) out.push("");
    blank = false;
    out.push(t);
  }
  return out.join("\n");
}

/**
 * Titre, texte lisible et liens d'une page HTML. Analyse en une passe avec un vrai analyseur HTML
 * (temps linéaire, quelle que soit la page) : si la page a un <main> ou un <article>, seul son texte est gardé.
 */
export function extractPage(html: string) {
  const stack: string[] = [];
  let ignored = 0;
  let mainDepth = -1; // profondeur de la pile quand le premier <main>/<article> s'est ouvert
  let mainDone = false;
  let inTitle = false;
  let title = "";
  let all = "";
  let main = "";
  const links: string[] = [];

  const add = (text: string) => {
    if (ignored) return;
    if (all.length < BUFFER_LIMIT) all += text;
    if (mainDepth >= 0 && main.length < BUFFER_LIMIT) main += text;
  };

  const parser = new Parser({
    onopentag(name, attribs) {
      stack.push(name);
      if (IGNORED.has(name)) ignored++;
      if (name === "title" && !title) inTitle = true;
      if (name === "a" && attribs.href && !attribs.href.startsWith("#")) links.push(attribs.href);
      if (name === "br") add("\n");
      if ((name === "main" || name === "article") && mainDepth < 0 && !mainDone) mainDepth = stack.length;
    },
    ontext(text) {
      if (inTitle) title += text;
      else add(text);
    },
    onclosetag(name) {
      const i = stack.lastIndexOf(name);
      if (i < 0) return; // fermeture sans ouverture : ignorée
      // Ferme aussi les balises restées ouvertes à l'intérieur (HTML mal formé)
      while (stack.length > i) {
        const closed = stack.pop() as string;
        if (IGNORED.has(closed)) ignored--;
        if (closed === "title") inTitle = false;
        if (BLOCKS.has(closed)) add("\n");
        if (mainDepth >= 0 && stack.length < mainDepth) { mainDepth = -1; mainDone = true; }
      }
    },
  });
  // Lecture par morceaux : on s'arrête dès que le plafond de balises est atteint
  let markup = 0;
  for (let i = 0; i < html.length && markup < MAX_MARKUP; i += CHUNK) {
    const chunk = html.slice(i, i + CHUNK);
    for (let at = chunk.indexOf("<"); at >= 0; at = chunk.indexOf("<", at + 1)) markup++;
    parser.write(chunk);
  }
  parser.end();

  return { title: title.replace(/\s+/g, " ").trim(), text: tidy(main.trim() ? main : all), links };
}
