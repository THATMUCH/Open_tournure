"use client";

import Link from "next/link";
import { useLocale } from "next-intl";
import { Plus } from "../../atoms/icons";
import { translate } from "@/lib/i18n/catalog";
import { useSession } from "@/lib/stores/session-store";

/** Bouton principal de la barre latérale : ajoute un site, dans l'éventuelle limite configurée. */
export function AddSiteButton() {
  const count = useSession((s) => s.profiles.length);
  const maxSites = useSession((s) => s.limits.sites);
  const locale = useLocale();
  if (maxSites !== null && count >= maxSites) {
    return (
      <button type="button" className="btn btn-primary" disabled title={translate(locale, "errors.PROFILS_LIMITE", { max: maxSites })}>
        <Plus />Ajouter un site
      </button>
    );
  }
  return <Link href="/sites/nouveau" className="btn btn-primary"><Plus />Ajouter un site</Link>;
}
