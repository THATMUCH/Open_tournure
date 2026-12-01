import en from "@/messages/en.json";
import fr from "@/messages/fr.json";
import { isLocale, type Locale } from "@/i18n/config";

const catalogs: Record<Locale, unknown> = { fr, en };

function lookup(catalog: unknown, path: string): string | undefined {
  const value = path.split(".").reduce<unknown>((acc, key) => {
    if (!acc || typeof acc !== "object") return undefined;
    return (acc as Record<string, unknown>)[key];
  }, catalog);
  return typeof value === "string" ? value : undefined;
}

/** Translate a dotted key. Used by pure modules (mail, quotas) that tests call without a request. */
export function translate(locale: string | null | undefined, path: string, vars?: Record<string, string | number>): string {
  const loc: Locale = isLocale(locale) ? locale : "fr";
  const template = lookup(catalogs[loc], path) ?? lookup(catalogs.fr, path) ?? path;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, key: string) => (vars[key] !== undefined ? String(vars[key]) : `{${key}}`));
}
