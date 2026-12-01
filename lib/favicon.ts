const attrs = (tag: string) => {
  const out: Record<string, string> = {};
  for (const m of tag.matchAll(/([a-z-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) out[m[1].toLowerCase()] = (m[2] ?? m[3] ?? m[4] ?? "").trim();
  return out;
};

/** Plus le score est bas, mieux c'est : on vise une icône d'environ 32 px, les formats vectoriels étant acceptés. */
function score(rel: string[], sizes: string, href: string, type: string): number {
  const isApple = rel.includes("apple-touch-icon");
  const svg = /svg/i.test(type) || /\.svg(\?|#|$)/i.test(href);
  const px = [...sizes.matchAll(/(\d+)x\d+/gi)].map((m) => Number(m[1]));
  const base = svg || /\bany\b/i.test(sizes) ? 0 : px.length ? Math.min(...px.map((n) => Math.abs(n - 32))) : 20;
  return base + (isApple ? 1000 : 0);
}

/** Choisit l'adresse du favicon déclaré dans le HTML d'une page, sinon `/favicon.ico` à la racine. */
export function pickFavicon(html: string, pageUrl: string): string {
  const base = new URL(pageUrl);
  let best: { url: string; s: number } | null = null;
  // Les icônes sont dans le <head>, qui peut peser plusieurs centaines de Ko (styles et données intégrés à la page)
  const end = html.search(/<\/head>/i);
  for (const tag of (end === -1 ? html : html.slice(0, end)).match(/<link\b[^>]*>/gi) ?? []) {
    const a = attrs(tag);
    const rel = (a.rel ?? "").toLowerCase().split(/\s+/);
    if (!a.href || !(rel.includes("icon") || rel.includes("apple-touch-icon")) || rel.includes("mask-icon")) continue;
    let url: URL;
    try { url = new URL(a.href.replace(/&amp;/g, "&"), base); } catch { continue; }
    if (url.protocol !== "https:" && url.protocol !== "http:") continue;
    const s = score(rel, a.sizes ?? "", url.pathname, a.type ?? "");
    if (!best || s < best.s) best = { url: url.toString(), s };
  }
  return best?.url ?? `${base.origin}/favicon.ico`;
}
