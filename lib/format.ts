import type { Locale } from "@/i18n/locales";
import { intlTag } from "@/i18n/locales";

export function formatDate(iso: string, locale: Locale = "fr") {
  return new Intl.DateTimeFormat(intlTag(locale), { day: "numeric", month: "short" }).format(new Date(iso));
}
export function formatNumber(n: number, locale: Locale = "fr") {
  return new Intl.NumberFormat(intlTag(locale)).format(n);
}
export function todayLabel(locale: Locale = "fr") {
  const s = new Intl.DateTimeFormat(intlTag(locale), { weekday: "long", day: "numeric", month: "long" }).format(new Date());
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "1er novembre" in French, "November 1" in English. */
export function longDate(d: Date, locale: Locale = "fr") {
  if (locale === "en") return new Intl.DateTimeFormat("en", { month: "long", day: "numeric" }).format(d);
  const month = new Intl.DateTimeFormat("fr-FR", { month: "long" }).format(d);
  return `${d.getDate() === 1 ? "1er" : d.getDate()} ${month}`;
}

/** Typographic apostrophes between two letters. */
export function typographicApostrophes(text: string) {
  return text.replace(/(\p{L})'(\p{L})/gu, "$1’$2");
}
