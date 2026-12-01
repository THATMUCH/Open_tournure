import { crawlerUserAgent } from "./crawler";
import { safeFetch } from "./safe-fetch";

const HEX = /#([0-9a-f]{3}|[0-9a-f]{6})\b/gi;
const BRAND_VAR = /--[\w-]*(?:primary|brand|accent|main|theme|couleur)[\w-]*\s*:\s*(#(?:[0-9a-f]{3}|[0-9a-f]{6}))\b/gi;

/** Couleurs par défaut de Bootstrap : elles figurent dans la feuille de style sans être celles de la marque. */
const FRAMEWORK_DEFAULTS = new Set(["#0D6EFD", "#6610F2", "#6F42C1", "#D63384", "#DC3545", "#FD7E14", "#FFC107", "#198754", "#20C997", "#0DCAF0", "#6C757D", "#0A58CA", "#0B5ED7", "#BB2D3B", "#157347"]);

function normalize(hex: string) {
  const h = hex.replace("#", "").toLowerCase();
  return "#" + (h.length === 3 ? h.split("").map((c) => c + c).join("") : h).toUpperCase();
}

function hsl(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return { s, l };
}

/** Couleurs de marque d'une feuille de style : les teintes vives les plus utilisées, sans gris, blanc ni noir. */
export function colorsFromCss(css: string, themeColor?: string | null, limit = 4): string[] {
  const score = new Map<string, number>();
  const add = (hex: string, w: number) => { const k = normalize(hex); score.set(k, (score.get(k) ?? 0) + w); };
  for (const m of css.matchAll(HEX)) add(m[0], 1);
  for (const m of css.matchAll(BRAND_VAR)) add(m[1], 10);
  if (themeColor && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(themeColor.trim())) add(themeColor.trim(), 15);
  return [...score.entries()]
    .filter(([hex]) => { const { s, l } = hsl(hex); return !FRAMEWORK_DEFAULTS.has(hex) && s >= 0.25 && l >= 0.1 && l <= 0.9; })
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([hex]) => hex);
}

/** Lit la page d'accueil et ses feuilles de style (4 au plus) pour en tirer les couleurs de la marque. */
export async function extractBrandColors(siteUrl: string): Promise<string[]> {
  const home = await safeFetch(siteUrl, { headers: { "User-Agent": crawlerUserAgent(), Accept: "text/html" }, timeoutMs: 10000, maxBytes: 1_500_000, truncate: true });
  if (!home.ok) return [];
  const html = await home.text();
  const base = new URL(siteUrl);
  const theme = html.match(/<meta[^>]+name=["']theme-color["'][^>]+content=["']([^"']+)["']/i)?.[1] ?? null;
  const inline = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join("\n");
  const links = [...html.matchAll(/<link[^>]+rel=["']stylesheet["'][^>]*>/gi)]
    .map((m) => m[0].match(/href=["']([^"']+)["']/i)?.[1])
    .flatMap((href) => { try { return href ? [new URL(href, base)] : []; } catch { return []; } })
    .filter((u) => ["http:", "https:"].includes(u.protocol))
    .slice(0, 4);
  const sheets = await Promise.allSettled(links.map(async (u) => {
    const r = await safeFetch(u, { timeoutMs: 8000, maxBytes: 600_000, truncate: true });
    return r.ok ? await r.text() : "";
  }));
  const css = [inline, ...sheets.map((s) => (s.status === "fulfilled" ? s.value : ""))].join("\n");
  return colorsFromCss(css, theme);
}
