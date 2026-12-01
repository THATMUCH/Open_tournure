/** Formats de téléchargement d'un article (voir `app/api/articles/[id]/export`). */
export const EXPORT_FORMATS = [
  { id: "pdf", label: "PDF" },
  { id: "docx", label: "Word (.docx)" },
  { id: "html", label: "HTML" },
  { id: "md", label: "Markdown" },
] as const;

export const exportUrl = (articleId: string, format: (typeof EXPORT_FORMATS)[number]["id"]) => `/api/articles/${articleId}/export?format=${format}`;
