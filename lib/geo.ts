import type { ContentLanguage } from "./content-language";

export type GeoCheck = {
  id: "answer" | "definition" | "question" | "list" | "figure" | "faq" | "author";
  pass: boolean;
};

export type GeoReport = {
  score: number;
  checks: GeoCheck[];
  /** A structure proxy, not a prediction of citations or rankings. */
  proxy: true;
};

function intro(markdown: string) {
  return markdown.split(/^##\s+/m)[0]?.trim() ?? "";
}

export function geoReport(markdown: string, language: ContentLanguage, opts?: { keyword?: string; author?: string; contentType?: string }): GeoReport {
  const head = intro(markdown);
  const words = head.split(/\s+/).filter(Boolean);
  const keyword = (opts?.keyword ?? "").trim().toLowerCase();
  const answer = words.length >= 25 && words.length <= 140;
  const definition = language === "en"
    ? /\b(is|means|refers to)\b/i.test(head) || (!!keyword && head.toLowerCase().includes(keyword))
    : /\b(est|désigne|signifie|consiste)\b/i.test(head) || (!!keyword && head.toLowerCase().includes(keyword));
  const question = /^#{2,3}\s+.+\?\s*$/m.test(markdown);
  const list = /(^|\n)([-*]|\d+\.)\s+\S/m.test(markdown) || /\|.+\|/.test(markdown);
  const figure = /\d/.test(markdown) && (/https?:\/\//.test(markdown) || /^##\s+Sources\b/m.test(markdown));
  const faq = /^##\s+(FAQ|Frequently asked questions|Questions fréquentes)\b/im.test(markdown);
  const author = !!opts?.author?.trim() && (markdown.toLowerCase().includes(opts.author.trim().toLowerCase()) || /author|auteur/i.test(markdown));
  const checks: GeoCheck[] = [
    { id: "answer", pass: answer },
    { id: "definition", pass: definition },
    { id: "question", pass: question },
    { id: "list", pass: list },
    { id: "figure", pass: figure },
    { id: "faq", pass: faq },
    { id: "author", pass: author },
  ];
  let score = Math.round((checks.filter((c) => c.pass).length / checks.length) * 100);
  if (opts?.contentType === "faq" && !faq) score = Math.min(score, 40);
  if ((opts?.contentType === "howto" || opts?.contentType === "listicle") && !list) score = Math.min(score, 50);
  return { score, checks, proxy: true };
}

export function geoPromptBlock(language: ContentLanguage) {
  return language === "en"
    ? "Optimise for AI answers: open with a direct answer, define the topic in the first paragraph, use at least one question heading, a list, a sourced figure, an FAQ, and the author name."
    : "Optimise pour les réponses IA : ouvre par une réponse directe, définis le sujet dès le premier paragraphe, ajoute un titre en question, une liste, un chiffre sourcé, une FAQ et le nom de l'auteur.";
}
