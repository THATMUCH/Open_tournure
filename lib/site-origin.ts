/**
 * Origine publique du site (ex. https://mon-site.fr). Derrière le proxy de l'hébergeur, `req.url`
 * pointe vers l'adresse interne du serveur (par exemple 0.0.0.0:3000) : on ne s'en sert jamais pour
 * construire une adresse de redirection. Sans dépendance Node, utilisable dans le middleware.
 */
export function siteOrigin(req: Request) {
  const env = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  if (env && /^https?:\/\//.test(env) && !/localhost|127\.0\.0\.1|0\.0\.0\.0/.test(env)) return env;
  const url = new URL(req.url);
  const host = req.headers.get("x-forwarded-host")?.split(",")[0].trim() || req.headers.get("host") || url.host;
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0].trim() || url.protocol.replace(":", "");
  return `${proto}://${host}`;
}
