import { parseOptionalLimit } from "./credits";
import { translate } from "./i18n/catalog";

/** Optional per-instance cap on sites via `MAX_SITES`. Unset or <= 0 means unlimited. */
export function maxProfiles(): number | null {
  return parseOptionalLimit(process.env.MAX_SITES);
}

export function profileLimitMessage(locale?: string | null) {
  const max = maxProfiles();
  return translate(locale, "errors.PROFILS_LIMITE", { max: max ?? 0 });
}

export const PROFILE_LIMIT_MESSAGE = profileLimitMessage("fr");
