export type ContentLanguage = "fr" | "en";

/** Language articles are written in. Independent from the interface locale. */
export function contentLanguage(profile: { content_language?: string | null } | null | undefined): ContentLanguage {
  return profile?.content_language === "en" ? "en" : "fr";
}
