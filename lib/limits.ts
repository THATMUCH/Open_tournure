import { translate } from "./i18n/catalog";

/** Sites included in a subscription. The database enforces the same limit. */
export const MAX_PROFILES = 3;

export function profileLimitMessage(locale?: string | null) {
  return translate(locale, "errors.PROFILS_LIMITE", { max: MAX_PROFILES });
}

export const PROFILE_LIMIT_MESSAGE = profileLimitMessage("fr");
