"use client";
import { useEffect, useState } from "react";
import "./site-mark.css";

// Une seule recherche par site et par chargement de page : le sélecteur se redessine souvent
const lookups = new Map<string, Promise<string | null>>();
function lookup(profileId: string) {
  let p = lookups.get(profileId);
  if (!p) {
    p = fetch(`/api/profils/${profileId}/favicon`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { url?: string | null } | null) => d?.url ?? null)
      .catch(() => null);
    lookups.set(profileId, p);
  }
  return p;
}

/** Pastille d'un site : son favicon (lu dans la page d'accueil du site), ou l'initiale de son nom s'il est absent ou illisible. */
export function SiteMark({ profileId, name, siteUrl }: { profileId: string; name: string; siteUrl: string | null | undefined }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setSrc(null);
    if (siteUrl) void lookup(profileId).then((u) => { if (live) setSrc(u); });
    return () => { live = false; };
  }, [profileId, siteUrl]);

  const show = src && failed !== src;
  return (
    <span className={`logo-mark${show ? " site-mark-has-icon" : ""}`} aria-hidden>
      {show
        // eslint-disable-next-line @next/next/no-img-element
        ? <img className="site-mark-icon" src={src} alt="" width={20} height={20} referrerPolicy="no-referrer" onError={() => setFailed(src)} />
        : name.slice(0, 1).toUpperCase()}
    </span>
  );
}
