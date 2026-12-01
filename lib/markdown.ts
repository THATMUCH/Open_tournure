import { Marked } from "marked";

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/**
 * Adresse acceptable dans un lien ou une image : http(s), mailto, tel ou chemin relatif.
 * Tout autre schéma (javascript:, data:, vbscript:…) est refusé, y compris déguisé avec des espaces ou des retours à la ligne.
 */
export function safeHref(href: string, { mail = true }: { mail?: boolean } = {}) {
  const trimmed = href.trim();
  const compact = trimmed.replace(/[\u0000- \u007f-\u009f]/g, "");
  const scheme = compact.match(/^([a-z][a-z0-9+.-]*):/i)?.[1].toLowerCase();
  if (!scheme) return trimmed;
  if (scheme === "http" || scheme === "https" || (mail && (scheme === "mailto" || scheme === "tel"))) return trimmed;
  return null;
}

const markdown = new Marked({
  async: false,
  gfm: true,
  renderer: {
    // Pas de HTML brut : il est affiché comme du texte
    html: ({ text }) => escapeHtml(text),
    link({ href, title, tokens }) {
      const inner = this.parser.parseInline(tokens);
      const safe = safeHref(href);
      if (!safe) return inner;
      return `<a href="${escapeHtml(safe)}"${title ? ` title="${escapeHtml(title)}"` : ""} rel="noopener noreferrer">${inner}</a>`;
    },
    image({ href, title, text }) {
      const safe = safeHref(href, { mail: false });
      if (!safe) return escapeHtml(text);
      return `<img src="${escapeHtml(safe)}" alt="${escapeHtml(text)}"${title ? ` title="${escapeHtml(title)}"` : ""}>`;
    },
  },
});

/** Markdown vers HTML sûr : ni HTML brut, ni lien ou image vers un schéma dangereux. */
export function renderMarkdown(md: string) {
  return markdown.parse(md) as string;
}
