/**
 * Destination interne issue d'un paramètre `next`, ou null si elle sort du site.
 * Le parseur d'URL traite « \\ » comme « / » : `/\\evil.com` donnerait `//evil.com`. On refuse donc
 * les antislashs et les caractères de contrôle, puis on vérifie l'origine du résultat.
 */
export function safeNext(next: string | null, origin: string) {
  if (!next || !next.startsWith("/") || next.startsWith("//") || /[\\\u0000-\u001f]/.test(next)) return null;
  try {
    const url = new URL(next, origin);
    return url.origin === origin ? url.pathname + url.search + url.hash : null;
  } catch {
    return null;
  }
}
