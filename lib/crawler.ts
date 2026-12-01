/**
 * User-Agent sent when Tournure reads a public page.
 * Set CRAWLER_USER_AGENT to override. Otherwise the public site URL is appended when it is absolute.
 */
export function crawlerUserAgent(env: NodeJS.ProcessEnv = process.env): string {
  const explicit = env.CRAWLER_USER_AGENT?.trim();
  if (explicit) return explicit;
  const site = env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  const contact = site && /^https?:\/\//i.test(site) ? ` (+${site})` : "";
  return `TournureBot/0.1${contact}`;
}
