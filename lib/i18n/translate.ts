import type { Locale } from "@/i18n/locales";
import en from "@/messages/en.json";
import fr from "@/messages/fr.json";

const CATALOGS = { fr, en } as const;

export type MessageVars = Record<string, string | number>;

function lookup(tree: unknown, path: string): string | undefined {
  let cur: unknown = tree;
  for (const part of path.split(".")) {
    if (!cur || typeof cur !== "object" || !(part in cur)) return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return typeof cur === "string" ? cur : undefined;
}

/** Translate a dotted key. Falls back to French, then to the key itself. */
export function t(locale: Locale, key: string, vars?: MessageVars): string {
  const template = lookup(CATALOGS[locale], key) ?? lookup(CATALOGS.fr, key) ?? key;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, name: string) => (name in vars ? String(vars[name]) : `{${name}}`));
}
