export type PageStat = {
  url: string;
  title: string;
  clicks: number;
  previousClicks: number;
  impressions: number;
  position: number;
  query: string;
};

export type RefreshReason = "decay" | "striking";

export type RefreshItem = PageStat & { reasons: RefreshReason[]; score: number };

/** A page is decaying when clicks fell by 20% or more over the last 28 days. Positions 8 to 20 are striking distance. */
export function classifyPage(stat: PageStat): RefreshItem {
  const reasons: RefreshReason[] = [];
  if (stat.previousClicks >= 10 && stat.clicks <= stat.previousClicks * 0.8) reasons.push("decay");
  if (stat.position >= 8 && stat.position <= 20) reasons.push("striking");
  const drop = stat.previousClicks ? (stat.previousClicks - stat.clicks) / stat.previousClicks : 0;
  const striking = stat.position >= 8 && stat.position <= 20 ? (21 - stat.position) / 13 : 0;
  return { ...stat, reasons, score: Math.round((drop * 70 + striking * 30) * 10) / 10 };
}

export function rankRefresh(stats: PageStat[]) {
  return stats.map(classifyPage).filter((item) => item.reasons.length).sort((a, b) => b.score - a.score);
}

export function demoRefreshStats(): PageStat[] {
  return [
    { url: "https://example.com/guides/matcha", title: "Guide du matcha", clicks: 40, previousClicks: 120, impressions: 2000, position: 11, query: "thé matcha" },
    { url: "https://example.com/blog/rituel", title: "Rituel du matin", clicks: 90, previousClicks: 80, impressions: 1500, position: 6, query: "rituel matcha" },
    { url: "https://example.com/services", title: "Offre", clicks: 20, previousClicks: 22, impressions: 400, position: 14, query: "cours matcha" },
  ];
}

export type RefreshChange = { heading: string; before: string; after: string };

/** Section-level suggestions. Nothing is applied until the caller accepts a change. */
export function refreshDiff(markdown: string, additions: string[]): RefreshChange[] {
  const intro = markdown.split(/^##\s+/m)[0]?.trim() || markdown.slice(0, 280);
  return additions.slice(0, 3).map((heading) => ({
    heading,
    before: intro.slice(0, 180),
    after: `${intro}\n\n## ${heading}\n\nÀ compléter avec une réponse courte et une source.`.trim(),
  }));
}
