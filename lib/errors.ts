import type { Locale } from "@/i18n/locales";
import { t } from "./i18n/translate";

/** Database exceptions, newest ASCII codes first, then the French texts older migrations still raise.
 *  36 RAISE statements in supabase/migrations collapse onto these messages. */
const DB_CODES: { needle: string; key: string }[] = [
  { needle: "INVITATION_INCONNUE", key: "Errors.sql.INVITATION_INCONNUE" },
  { needle: "INVITATION_UTILISEE", key: "Errors.sql.INVITATION_UTILISEE" },
  { needle: "INVITATION_EXPIREE", key: "Errors.sql.INVITATION_EXPIREE" },
  { needle: "INVITATION_PROPRE_EQUIPE", key: "Errors.sql.INVITATION_PROPRE_EQUIPE" },
  { needle: "DEJA_EN_EQUIPE", key: "Errors.sql.DEJA_EN_EQUIPE" },
  { needle: "EQUIPE_NON_VIDE", key: "Errors.sql.EQUIPE_NON_VIDE" },
  { needle: "COMPTE_AVEC_PROFILS", key: "Errors.sql.COMPTE_AVEC_PROFILS" },
  { needle: "EQUIPE_COMPLETE", key: "Errors.sql.EQUIPE_COMPLETE" },
  { needle: "SITE_DEJA_UTILISE", key: "Errors.sql.SITE_DEJA_UTILISE" },
  { needle: "PROFILS_LIMITE", key: "Errors.sql.PROFILS_LIMITE" },
  { needle: "QUOTA_INCONNU", key: "Errors.sql.QUOTA_INCONNU" },
  { needle: "AUTH_REQUISE", key: "Errors.sql.AUTH_REQUISE" },
  { needle: "Invitation invalide ou expirée", key: "Errors.sql.INVITATION_INVALIDE" },
  { needle: "C'est votre propre équipe", key: "Errors.sql.INVITATION_PROPRE_EQUIPE" },
  { needle: "Vous faites déjà partie d'une équipe", key: "Errors.sql.DEJA_EN_EQUIPE" },
  { needle: "Votre équipe a déjà des membres", key: "Errors.sql.EQUIPE_NON_VIDE" },
  { needle: "Ce compte a déjà ses propres profils", key: "Errors.sql.COMPTE_AVEC_PROFILS" },
  { needle: "Cette équipe est complète", key: "Errors.sql.EQUIPE_COMPLETE" },
  { needle: "Paramètres invalides", key: "Errors.sql.PARAMETRES_INVALIDES" },
  { needle: "Votre abonnement inclut 3 profils", key: "Errors.sql.PROFILS_MAX_LEGACY" },
  { needle: "Connexion requise", key: "Errors.sql.CONNEXION_REQUISE" },
];

export function dbErrorMessage(raw: string, locale: Locale = "fr", fallbackKey = "Errors.generic") {
  const hit = DB_CODES.find((c) => raw.includes(c.needle));
  return t(locale, hit?.key ?? fallbackKey);
}
