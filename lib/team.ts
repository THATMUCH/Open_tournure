import { sqlErrorCode } from "./db-errors";
import { translate } from "./i18n/catalog";

const TEAM_CODES = new Set([
  "AUTH_REQUISE",
  "INVITATION_INCONNUE",
  "INVITATION_UTILISEE",
  "INVITATION_EXPIREE",
  "INVITATION_PROPRE_EQUIPE",
  "DEJA_EN_EQUIPE",
  "EQUIPE_NON_VIDE",
  "COMPTE_AVEC_PROFILS",
  "EQUIPE_COMPLETE",
]);

/** Message shown for a team SQL error. Unknown database text is never forwarded. */
export function teamErrorMessage(raw: string, locale?: string | null) {
  const code = sqlErrorCode(raw);
  if (code && TEAM_CODES.has(code)) return translate(locale, `errors.${code}`);
  return translate(locale, "errors.unknownInvite");
}

export type InviteState = "valid" | "used" | "expired" | "unknown" | "member";
