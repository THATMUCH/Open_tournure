import type { Locale } from "@/i18n/locales";
import { dbErrorMessage } from "./errors";

/** Messages for SQL team-function error codes. The database returns ASCII codes, not accented text. */
export function teamErrorMessage(raw: string, locale: Locale = "fr") {
  return dbErrorMessage(raw, locale, "Errors.inviteFailed");
}

export type InviteState = "valid" | "used" | "expired" | "unknown" | "member";
