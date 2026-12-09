import type { ContentLanguage } from "./content-language";
import { buildJsonLd, jsonLdScript } from "./jsonld";
import { renderMarkdown } from "./markdown";
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import type { Article } from "./types";

/** Markdown vers HTML sûr (voir renderMarkdown). */
export const toHtml = renderMarkdown;

export function toMarkdownFile(a: Article) {
  const front = [
    "---",
    `title: "${a.title.replace(/"/g, '\\"')}"`,
    a.meta_title ? `meta_title: "${a.meta_title.replace(/"/g, '\\"')}"` : null,
    a.meta_description ? `meta_description: "${a.meta_description.replace(/"/g, '\\"')}"` : null,
    `keyword: "${a.keyword}"`,
    "---",
    "",
  ].filter((l) => l !== null).join("\n");
  return `${front}# ${a.title}\n\n${a.content_md}\n`;
}

export function toHtmlFile(a: Article, cover?: { url: string; alt: string } | null, language: ContentLanguage = "fr") {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  return `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<title>${esc(a.title)}</title>
${a.meta_description ? `<meta name="description" content="${esc(a.meta_description)}">` : ""}
${jsonLdScript(buildJsonLd({ title: a.title, description: a.meta_description, language, markdown: a.content_md, keyword: a.keyword, url: a.published_url }))}
<style>body{font-family:Georgia,serif;line-height:1.7;color:#222;max-width:720px;margin:40px auto;padding:0 20px}h1,h2,h3{font-family:system-ui,sans-serif;line-height:1.25}img{max-width:100%;height:auto;border-radius:8px}blockquote{border-left:3px solid #ccc;margin:0;padding-left:16px;color:#555}</style>
</head>
<body>
<article>
<h1>${esc(a.title)}</h1>
${cover ? `<img src="${esc(cover.url)}" alt="${esc(cover.alt)}">\n` : ""}
${toHtml(a.content_md)}
</article>
</body>
</html>
`;
}

/** Transforme du texte Markdown en runs (gras et italique simples). */
function runs(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|_[^_]+_)/g).filter(Boolean);
  return parts.map((p) => {
    if (/^\*\*.+\*\*$/.test(p)) return new TextRun({ text: p.slice(2, -2), bold: true });
    if (/^(\*|_).+(\*|_)$/.test(p)) return new TextRun({ text: p.slice(1, -1), italics: true });
    return new TextRun(p.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1"));
  });
}

export async function toDocx(a: Article) {
  const children: Paragraph[] = [new Paragraph({ text: a.title, heading: HeadingLevel.TITLE })];
  for (const block of a.content_md.split(/\n{2,}/)) {
    const b = block.trim();
    if (!b) continue;
    if (b.startsWith("### ")) children.push(new Paragraph({ text: b.slice(4), heading: HeadingLevel.HEADING_3 }));
    else if (b.startsWith("## ")) children.push(new Paragraph({ text: b.slice(3), heading: HeadingLevel.HEADING_2 }));
    else if (/^[-*] /m.test(b)) {
      for (const line of b.split("\n")) {
        const t = line.replace(/^[-*]\s+/, "").trim();
        if (t) children.push(new Paragraph({ children: runs(t), bullet: { level: 0 } }));
      }
    } else children.push(new Paragraph({ children: runs(b.replace(/\n/g, " ")) }));
  }
  const doc = new Document({ creator: "Tournure", title: a.title, sections: [{ children }] });
  return Packer.toBuffer(doc);
}

export function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}
