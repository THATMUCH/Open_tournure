import { crawlerUserAgent } from "./crawler";
import { extractPage } from "./html-text";
import { safeFetch } from "./safe-fetch";

export function normalizeUrl(input: string) {
  const raw = input.trim();
  const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Seules les adresses http et https sont acceptées");
  return url;
}

/** Récupère une page publique et renvoie son titre et son texte. */
export async function fetchPage(input: string, maxChars = 20000) {
  const url = normalizeUrl(input);
  // Adresses internes refusées à chaque redirection, lecture plafonnée à 1,5 Mo
  const res = await safeFetch(url, {
    headers: { "User-Agent": crawlerUserAgent(), Accept: "text/html" },
    timeoutMs: 12000, maxBytes: 1_500_000, truncate: true,
  });
  if (!res.ok) throw new Error(`La page a répondu ${res.status}`);
  const html = await res.text();
  const page = extractPage(html);
  return { url: url.toString(), title: page.title || url.hostname, text: page.text.slice(0, maxChars), links: page.links };
}

/** Lit la page d'accueil et quelques pages internes pour l'onboarding. */
export async function crawlSite(input: string, maxPages = 5) {
  const home = await fetchPage(input, 8000);
  const base = new URL(home.url);
  // Adresses comparées sans barre finale : « /fr » et « /fr/ » sont la même page, dont la page d'accueil elle-même
  const key = (u: URL) => u.origin + (u.pathname.replace(/\/+$/, "") || "/");
  const seen = new Set([key(new URL(home.url))]);
  const internal = home.links
    .map((l) => { try { return new URL(l, base); } catch { return null; } })
    .filter((u): u is URL => !!u && u.hostname === base.hostname && u.pathname !== "/" && !/\.(jpg|png|pdf|zip|webp)$/i.test(u.pathname))
    .filter((u) => { const k = key(u); if (seen.has(k)) return false; seen.add(k); return true; })
    .map((u) => u.origin + u.pathname)
    .slice(0, maxPages - 1);
  // Pages internes lues en parallèle ; celles qui échouent sont ignorées
  const rest = await Promise.allSettled(internal.map((link) => fetchPage(link, 4000)));
  return [home, ...rest.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []))];
}
