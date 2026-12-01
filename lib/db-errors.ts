import { translate } from "./i18n/catalog";

/** ASCII codes raised by current SQL functions, plus quota reasons returned as JSON. */
export const SQL_ERROR_CODES = [
  "AUTH_REQUISE",
  "INVITATION_INCONNUE",
  "INVITATION_UTILISEE",
  "INVITATION_EXPIREE",
  "INVITATION_PROPRE_EQUIPE",
  "DEJA_EN_EQUIPE",
  "EQUIPE_NON_VIDE",
  "COMPTE_AVEC_PROFILS",
  "EQUIPE_COMPLETE",
  "SITE_DEJA_UTILISE",
  "PROFILS_LIMITE",
  "QUOTA_INCONNU",
  "PARAMETRES_INVALIDES",
] as const;

export type SqlErrorCode = (typeof SQL_ERROR_CODES)[number];

/** French messages from older function bodies, matched if a database was not fully migrated. */
const LEGACY: ReadonlyArray<readonly [string, SqlErrorCode]> = [
  ["Connexion requise", "AUTH_REQUISE"],
  ["Invitation invalide ou expirée", "INVITATION_EXPIREE"],
  ["propre équipe", "INVITATION_PROPRE_EQUIPE"],
  ["déjà partie d'une équipe", "DEJA_EN_EQUIPE"],
  ["déjà des membres", "EQUIPE_NON_VIDE"],
  ["propres profils", "COMPTE_AVEC_PROFILS"],
  ["équipe est complète", "EQUIPE_COMPLETE"],
  ["Paramètres invalides", "PARAMETRES_INVALIDES"],
  ["profils de marque au maximum", "PROFILS_LIMITE"],
];

export function sqlErrorCode(raw: string): SqlErrorCode | null {
  const code = SQL_ERROR_CODES.find((item) => raw.includes(item));
  if (code) return code;
  const legacy = LEGACY.find(([needle]) => raw.includes(needle));
  return legacy ? legacy[1] : null;
}

export function sqlErrorMessage(raw: string, locale?: string | null, vars?: Record<string, string | number>): string | null {
  const code = sqlErrorCode(raw);
  if (!code) return null;
  return translate(locale, `errors.${code}`, code === "PROFILS_LIMITE" ? { max: 3, ...vars } : vars);
}
