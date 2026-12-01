import type { Locale } from "@/i18n/locales";
import { t } from "./i18n/translate";

/** Sites included in a subscription. The database enforces the same limit. */
export const MAX_PROFILES = 3;

export function profileLimitMessage(locale: Locale = "fr") {
  return t(locale, "Errors.profileLimit", { max: MAX_PROFILES });
}

export const PROFILE_LIMIT_MESSAGE = profileLimitMessage("fr");
