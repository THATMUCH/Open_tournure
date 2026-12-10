export type CloseTopic = { title: string; keyword: string; href: string; score: number };

function tokens(text: string) {
  return new Set(
    text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w.length > 2),
  );
}

function jaccard(a: Set<string>, b: Set<string>) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const item of a) if (b.has(item)) inter++;
  return inter / (a.size + b.size - inter);
}

/** Warns when a keyword or title is close to an existing page. 1 means the same tokens. */
export function closeTopics(query: string, pages: { title: string; keyword?: string; href: string }[], threshold = 0.45): CloseTopic[] {
  const q = tokens(query);
  return pages
    .map((page) => ({ title: page.title, keyword: page.keyword ?? "", href: page.href, score: Math.max(jaccard(q, tokens(page.title)), jaccard(q, tokens(page.keyword ?? ""))) }))
    .filter((page) => page.score >= threshold)
    .sort((a, b) => b.score - a.score);
}

function shingles(text: string, size = 5) {
  const words = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean);
  const out = new Set<string>();
  for (let i = 0; i <= words.length - size; i++) out.add(words.slice(i, i + size).join(" "));
  return out;
}

export type Overlap = { excerpt: string; source: string; score: number };

/** Flags passages whose 5-word shingles overlap a competitor page above the threshold. */
export function originality(markdown: string, sources: { url: string; text: string }[], threshold = 0.5): Overlap[] {
  const paragraphs = markdown.split(/\n\s*\n/).map((p) => p.replace(/^#+\s+/gm, "").trim()).filter((p) => p.split(/\s+/).length >= 8);
  const flags: Overlap[] = [];
  for (const paragraph of paragraphs) {
    const mine = shingles(paragraph);
    if (mine.size < 2) continue;
    for (const source of sources) {
      const score = jaccard(mine, shingles(source.text));
      if (score >= threshold) flags.push({ excerpt: paragraph.slice(0, 220), source: source.url, score: Math.round(score * 100) / 100 });
    }
  }
  return flags;
}

export type QueryHit = { query: string; urls: string[] };

/** Two URLs ranking for the same query are a cannibalisation signal. */
export function sharedQueries(rows: { query: string; url: string }[]): QueryHit[] {
  const byQuery = new Map<string, Set<string>>();
  for (const row of rows) {
    const set = byQuery.get(row.query) ?? new Set<string>();
    set.add(row.url);
    byQuery.set(row.query, set);
  }
  return [...byQuery.entries()].filter(([, urls]) => urls.size > 1).map(([query, urls]) => ({ query, urls: [...urls] }));
}
