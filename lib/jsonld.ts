import type { ContentLanguage } from "./content-language";

export type FaqItem = { question: string; answer: string };

export type JsonLdAuthor = { name?: string; url?: string };

const FAQ_HEADING = /^##\s+(FAQ|Frequently asked questions|Questions fréquentes)\s*$/i;

/** Pulls question/answer pairs from an FAQ heading. French and English headings are both recognised. */
export function extractFaq(markdown: string): FaqItem[] {
  const lines = markdown.split("\n");
  let inFaq = false;
  const items: FaqItem[] = [];
  let question = "";
  let answer: string[] = [];
  const push = () => {
    const text = answer.join(" ").replace(/\s+/g, " ").trim();
    if (question && text) items.push({ question, answer: text });
    question = "";
    answer = [];
  };
  for (const line of lines) {
    if (FAQ_HEADING.test(line.trim())) { inFaq = true; continue; }
    if (!inFaq) continue;
    if (/^##\s+/.test(line)) { push(); break; }
    const h3 = line.match(/^###\s+(.+)/);
    if (h3) { push(); question = h3[1].trim(); continue; }
    if (question && line.trim() && !line.startsWith("#")) answer.push(line.trim());
  }
  push();
  return items;
}

export function extractHowTo(markdown: string, language: ContentLanguage): { name: string; steps: string[] } | null {
  const heading = language === "en" ? /^##\s+How to .+/i : /^##\s+Comment .+/i;
  const lines = markdown.split("\n");
  let name = "";
  let on = false;
  const steps: string[] = [];
  for (const line of lines) {
    if (heading.test(line.trim())) { name = line.replace(/^##\s+/, "").trim(); on = true; continue; }
    if (on && /^##\s+/.test(line)) break;
    if (on && /^([-*]|\d+\.)\s+/.test(line.trim())) steps.push(line.replace(/^([-*]|\d+\.)\s+/, "").trim());
  }
  return name && steps.length >= 2 ? { name, steps } : null;
}

export function buildJsonLd(input: {
  title: string;
  description?: string | null;
  url?: string | null;
  date?: string;
  language: ContentLanguage;
  markdown: string;
  author?: JsonLdAuthor;
  keyword?: string;
}) {
  const graph: Record<string, unknown>[] = [];
  const article: Record<string, unknown> = {
    "@type": "Article",
    headline: input.title.slice(0, 110),
    inLanguage: input.language,
    dateModified: input.date ?? new Date().toISOString().slice(0, 10),
  };
  if (input.description) article.description = input.description;
  if (input.url) article.mainEntityOfPage = input.url;
  if (input.keyword) article.keywords = input.keyword;
  if (input.author?.name) article.author = { "@type": "Person", name: input.author.name, ...(input.author.url ? { url: input.author.url } : {}) };
  graph.push(article);

  const faq = extractFaq(input.markdown);
  if (faq.length) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: faq.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      })),
    });
  }
  const howTo = extractHowTo(input.markdown, input.language);
  if (howTo) {
    graph.push({
      "@type": "HowTo",
      name: howTo.name,
      step: howTo.steps.map((text, i) => ({ "@type": "HowToStep", position: i + 1, text })),
    });
  }
  if (input.url) {
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: input.language === "en" ? "Home" : "Accueil", item: input.url.replace(/\/[^/]*$/, "") || input.url },
        { "@type": "ListItem", position: 2, name: input.title, item: input.url },
      ],
    });
  }
  return { "@context": "https://schema.org", "@graph": graph };
}

export function jsonLdScript(data: unknown) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return `<script type="application/ld+json">${json}</script>`;
}

/** Rejects a document that is not schema.org JSON-LD with a known type. */
export function validateJsonLd(data: unknown): string[] {
  const errors: string[] = [];
  if (!data || typeof data !== "object") return ["not an object"];
  const doc = data as Record<string, unknown>;
  if (doc["@context"] !== "https://schema.org") errors.push("@context");
  const nodes = Array.isArray(doc["@graph"]) ? doc["@graph"] as Record<string, unknown>[] : [doc];
  const allowed = new Set(["Article", "FAQPage", "HowTo", "BreadcrumbList", "Person", "Question", "Answer", "HowToStep", "ListItem"]);
  for (const node of nodes) {
    const type = node["@type"];
    if (typeof type !== "string" || !allowed.has(type)) errors.push(`type ${String(type)}`);
  }
  return errors;
}
