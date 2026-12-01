/** Cookie du site actif : lu et validé par le serveur, écrit par le navigateur quand on change de site. */
export const ACTIVE_SITE_COOKIE = "tournure-site";

/** Le cookie s'il désigne un site existant, sinon le repli, sinon le premier site, sinon `null`. */
export function resolveActiveSiteId(cookieValue: string | undefined, sites: { id: string }[], fallbackId?: string | null): string | null {
  const known = (id: string | null | undefined) => (id && sites.some((s) => s.id === id) ? id : null);
  return known(cookieValue) ?? known(fallbackId) ?? sites[0]?.id ?? null;
}

/** À appeler dans un handler du navigateur uniquement. */
export function writeActiveSiteCookie(id: string) {
  document.cookie = `${ACTIVE_SITE_COOKIE}=${encodeURIComponent(id)}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
}
