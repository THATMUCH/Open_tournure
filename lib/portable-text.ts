import { safeHref } from "./markdown";

/** Markdown (celui des articles Tournure) vers Portable Text, le format de contenu de Sanity. */

type Span = { _type: "span"; _key: string; text: string; marks: string[] };
type MarkDef = { _key: string; _type: "link"; href: string };
export type PtBlock = {
  _type: "block"; _key: string; style: "normal" | "h2" | "h3" | "h4" | "blockquote";
  children: Span[]; markDefs: MarkDef[]; listItem?: "bullet" | "number"; level?: number;
};

let counter = 0;
const key = () => `k${(counter++).toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** Texte avec **gras**, *italique* et [liens](url) vers des spans. */
function inline(text: string): { children: Span[]; markDefs: MarkDef[] } {
  const markDefs: MarkDef[] = [];
  const children: Span[] = [];
  const re = /\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|_([^_\s][^_]*)_|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  const push = (t: string, marks: string[] = []) => { if (t) children.push({ _type: "span", _key: key(), text: t, marks }); };
  for (let m = re.exec(text); m; m = re.exec(text)) {
    push(text.slice(last, m.index));
    if (m[1] !== undefined) push(m[1], ["strong"]);
    else if (m[2] !== undefined || m[3] !== undefined) push(m[2] ?? m[3], ["em"]);
    else {
      const href = safeHref(m[5]);
      if (!href) push(m[4]); // schéma dangereux : on garde le texte sans le lien
      else {
        const def: MarkDef = { _key: key(), _type: "link", href };
        markDefs.push(def);
        push(m[4], [def._key]);
      }
    }
    last = m.index + m[0].length;
  }
  push(text.slice(last));
  if (!children.length) push("");
  return { children, markDefs };
}

function block(style: PtBlock["style"], text: string, list?: "bullet" | "number"): PtBlock {
  const { children, markDefs } = inline(text);
  return { _type: "block", _key: key(), style, children, markDefs, ...(list ? { listItem: list, level: 1 } : {}) };
}

export type PtImage = { _type: "image"; _key: string; asset: { _type: "reference"; _ref: string }; alt: string };

/** Les images du Markdown (`![alt](url)` seul sur une ligne) deviennent des blocs image si `images` donne leur asset Sanity. */
export function markdownToPortableText(md: string): PtBlock[];
export function markdownToPortableText(md: string, images: Record<string, string>): (PtBlock | PtImage)[];
export function markdownToPortableText(md: string, images: Record<string, string> = {}): (PtBlock | PtImage)[] {
  const out: (PtBlock | PtImage)[] = [];
  let para: string[] = [];
  const flush = () => { if (para.length) { out.push(block("normal", para.join(" "))); para = []; } };
  for (const raw of md.replace(/\r/g, "").split("\n")) {
    const line = raw.trimEnd();
    let m: RegExpMatchArray | null;
    if (!line.trim()) flush();
    else if ((m = line.trim().match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/))) {
      flush();
      if (images[m[2]]) out.push({ _type: "image", _key: key(), asset: { _type: "reference", _ref: images[m[2]] }, alt: m[1] });
    }
    else if ((m = line.match(/^(#{1,4})\s+(.*)$/))) {
      flush();
      // Le H1 est le titre de l'article : on descend d'un niveau pour éviter un second H1
      out.push(block(m[1].length <= 2 ? "h2" : m[1].length === 3 ? "h3" : "h4", m[2]));
    } else if ((m = line.match(/^\s*[-*+]\s+(.*)$/))) { flush(); out.push(block("normal", m[1], "bullet")); }
    else if ((m = line.match(/^\s*\d+[.)]\s+(.*)$/))) { flush(); out.push(block("normal", m[1], "number")); }
    else if ((m = line.match(/^>\s?(.*)$/))) { flush(); out.push(block("blockquote", m[1])); }
    else para.push(line.trim());
  }
  flush();
  return out;
}
