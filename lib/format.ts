import { intlTag } from "@/i18n/config";

export function formatDate(iso: string, locale?: string | null) {
  return new Intl.DateTimeFormat(intlTag(locale), { day: "numeric", month: "short" }).format(new Date(iso));
}
export function formatNumber(n: number, locale?: string | null) {
  return new Intl.NumberFormat(intlTag(locale)).format(n);
}
export function todayLabel(locale?: string | null) {
  const s = new Intl.DateTimeFormat(intlTag(locale), { weekday: "long", day: "numeric", month: "long" }).format(new Date());
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** French: "1er novembre". English: "November 1". */
export function longDate(d: Date, locale?: string | null) {
  if (locale === "en") return new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric" }).format(d);
  const month = new Intl.DateTimeFormat("fr-FR", { month: "long" }).format(d);
  return `${d.getDate() === 1 ? "1er" : d.getDate()} ${month}`;
}

/** Apostrophes typographiques entre deux lettres (« l'article » devient « l’article »), comme dans le reste de l'interface. */
export function typographicApostrophes(text: string) {
  return text.replace(/(\p{L})'(\p{L})/gu, "$1’$2");
}
