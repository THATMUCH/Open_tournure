"use client";

import Link from "next/link";
import { Plus } from "../../atoms/icons";
import { MAX_PROFILES, PROFILE_LIMIT_MESSAGE } from "@/lib/limits";
import { useSession } from "@/lib/stores/session-store";

/** Bouton principal de la barre latérale : ajoute un site, tant que l'abonnement le permet. */
export function AddSiteButton() {
  const count = useSession((s) => s.profiles.length);
  if (count >= MAX_PROFILES) {
    return <button type="button" className="btn btn-primary" disabled title={PROFILE_LIMIT_MESSAGE}><Plus />Ajouter un site</button>;
  }
  return <Link href="/sites/nouveau" className="btn btn-primary"><Plus />Ajouter un site</Link>;
}
