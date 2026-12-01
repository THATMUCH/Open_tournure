/** User-Agent sent when reading a public page the user asked us to fetch.
 *  Set CRAWLER_USER_AGENT, or it is built from NEXT_PUBLIC_SITE_URL. */
export function crawlerUserAgent() {
  const explicit = process.env.CRAWLER_USER_AGENT?.trim();
  if (explicit) return explicit;
  const site = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  return site ? `TournureBot/0.1 (+${site})` : "TournureBot/0.1";
}
