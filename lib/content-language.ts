/** Language of generated articles. Independent from the interface locale. */
export const contentLanguages = ["fr", "en"] as const;

export type ContentLanguage = (typeof contentLanguages)[number];

export function contentLanguage(value: string | null | undefined): ContentLanguage {
  return value === "en" ? "en" : "fr";
}
