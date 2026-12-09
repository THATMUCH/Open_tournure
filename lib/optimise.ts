import type { ContentLanguage } from "./content-language";
import type { CoverageTerm } from "./coverage";

export type SectionRewrite = {
  id: string;
  heading: string;
  before: string;
  after: string;
  terms: string[];
};

export type ArticleSection = { heading: string; body: string; start: number; end: number };

/** Splits a markdown article into H2 sections. The introduction has an empty heading. */
export function sectionsOf(markdown: string): ArticleSection[] {
  const lines = markdown.split("\n");
  const sections: ArticleSection[] = [];
  let heading = "";
  let body: string[] = [];
  let start = 0;
  let offset = 0;
  const push = (end: number) => {
    const text = body.join("\n").trim();
    if (heading || text) sections.push({ heading, body: text, start, end });
  };
  for (const line of lines) {
    if (/^##\s+/.test(line)) {
      push(offset);
      heading = line.replace(/^##\s+/, "").trim();
      body = [];
      start = offset + line.length + 1;
    } else body.push(line);
    offset += line.length + 1;
  }
  push(markdown.length);
  return sections.filter((s) => s.body || s.heading);
}

function sentence(language: ContentLanguage, term: string) {
  return language === "en"
    ? `A concrete point worth stating here is ${term}, with one example a reader can reuse.`
    : `Un point concret à poser ici : ${term}, avec un exemple que le lecteur peut réutiliser.`;
}

/** Deterministic section rewrites for missing terms. Nothing is applied until the caller accepts a diff. */
export function suggestRewrites(markdown: string, terms: CoverageTerm[], language: ContentLanguage): SectionRewrite[] {
  const missing = terms.filter((t) => t.status === "missing" || t.status === "under").slice(0, 4);
  if (!missing.length) return [];
  const sections = sectionsOf(markdown).filter((s) => s.body);
  if (!sections.length) return [];
  return missing.map((term, i) => {
    const section = sections[i % sections.length];
    const before = section.body;
    const after = `${before}\n\n${sentence(language, term.term)}`.trim();
    return { id: `${section.heading || "intro"}:${term.term}`, heading: section.heading || (language === "en" ? "Introduction" : "Introduction"), before, after, terms: [term.term] };
  });
}

export function applyRewrite(markdown: string, rewrite: SectionRewrite): string {
  if (!markdown.includes(rewrite.before)) return markdown;
  return markdown.replace(rewrite.before, rewrite.after);
}
