/** UI locales shipped today. More can be added (es, de, pt-BR, it) by dropping a messages file in. */
export const locales = ["fr", "en"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "fr";

export const localeCookie = "NEXT_LOCALE";

export function isLocale(value: string | null | undefined): value is Locale {
  return value === "fr" || value === "en";
}

/** BCP 47 tag used for dates and numbers. Content language is a separate setting. */
export function intlTag(locale: string | null | undefined): string {
  return locale === "en" ? "en-US" : "fr-FR";
}

/** First Accept-Language entry wins when it is a shipped locale. Otherwise French. */
export function negotiateLocale(header: string | null | undefined): Locale {
  if (!header) return defaultLocale;
  for (const part of header.split(",")) {
    const tag = part.split(";")[0]?.trim().toLowerCase() ?? "";
    const base = tag.split("-")[0];
    if (isLocale(base)) return base;
  }
  return defaultLocale;
}
