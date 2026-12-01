/** Manipulation des images dans le Markdown d'un article (`![alt](url)` sur sa propre ligne). */

const H2 = /^##\s+(.*)$/;
const IMG = /^!\[[^\]]*\]\(([^)\s]+)\)\s*$/;

export type Section = { heading: string; imageUrl: string | null };

/** Les H2 de l'article, avec l'image qui les illustre le cas échéant. */
export function sectionsOf(md: string): Section[] {
  const out: Section[] = [];
  for (const line of md.split("\n")) {
    const h = line.match(H2);
    if (h) { out.push({ heading: h[1].trim(), imageUrl: null }); continue; }
    const img = line.trim().match(IMG);
    if (img && out.length) out[out.length - 1].imageUrl ??= img[1];
  }
  return out;
}

/** Place l'image après le premier paragraphe de la section, pour ne pas séparer le titre de son texte. */
export function insertImageAfterSection(md: string, heading: string, snippet: string) {
  const lines = md.split("\n");
  const at = lines.findIndex((l) => H2.test(l) && l.match(H2)![1].trim() === heading.trim());
  if (at < 0) return md;
  let i = at + 1;
  while (i < lines.length && !lines[i].trim()) i++;
  while (i < lines.length && lines[i].trim() && !/^#{1,6}\s/.test(lines[i])) i++;
  lines.splice(i, 0, "", snippet);
  return lines.join("\n").replace(/\n{3,}/g, "\n\n");
}

export function removeImage(md: string, url: string) {
  return md.split("\n").filter((l) => !(IMG.test(l.trim()) && l.includes(`(${url})`))).join("\n").replace(/\n{3,}/g, "\n\n");
}
