import type { Article, StrategyTopic } from "./types";

/** Statut d'un contenu, du sujet proposé à l'article en ligne. */
export type Stage = "idee" | "accepte" | "redaction" | "echec" | "relire" | "cms" | "planifie" | "publie";

export type ArticleRow = Pick<Article, "id" | "title" | "keyword" | "status" | "seo_score" | "word_count" | "updated_at" | "published_url">;

/** Une ligne de la page Contenu : un sujet du calendrier, son article, ou un article écrit sans sujet. */
export type ContentItem = {
  key: string;
  stage: Stage;
  title: string;
  keyword: string;
  plannedFor: string | null;
  topic: StrategyTopic | null;
  article: ArticleRow | null;
  updatedAt: string;
};

export const STAGE_LABEL: Record<Stage, string> = {
  idee: "Idée", accepte: "Accepté", redaction: "En rédaction", echec: "Échec",
  relire: "À relire", cms: "Brouillon CMS", planifie: "Planifié", publie: "Publié",
};

export const STAGE_BADGE: Record<Stage, string> = {
  idee: "badge badge-neutral", accepte: "badge badge-ok", redaction: "badge badge-info", echec: "badge badge-danger",
  relire: "badge badge-warn", cms: "badge badge-warn", planifie: "badge badge-info", publie: "badge badge-ok",
};

/** Ordre des statuts dans les filtres : celui du parcours d'un contenu. */
export const STAGES: readonly Stage[] = ["idee", "accepte", "redaction", "echec", "relire", "cms", "planifie", "publie"];

/** Filtre de la liste : « tous », ou l'un des statuts de la colonne Statut. */
export type FilterId = "tous" | Stage;

const ARTICLE_STAGE: Record<Article["status"], Stage> = { brouillon: "relire", brouillon_cms: "cms", planifie: "planifie", publie: "publie" };

function stageOf(topic: StrategyTopic | null, article: ArticleRow | null): Stage {
  if (topic && (topic.status === "propose" || topic.status === "valide" || topic.status === "en_redaction" || topic.status === "echec")) {
    return ({ propose: "idee", valide: "accepte", en_redaction: "redaction", echec: "echec" } as const)[topic.status];
  }
  if (article) return ARTICLE_STAGE[article.status];
  // Sujet prêt ou envoyé dont l'article n'est pas (encore) chargé dans la liste
  return topic?.status === "publie" ? "cms" : "relire";
}

/**
 * Fusionne les sujets du calendrier et les articles : un sujet et son article forment une seule ligne,
 * un article sans sujet garde la sienne. Les lignes datées passent d'abord, par date ; les autres par modification récente.
 */
export function toContentItems(topics: StrategyTopic[], articles: ArticleRow[]): ContentItem[] {
  const byId = new Map(articles.map((a) => [a.id, a]));
  const linked = new Set<string>();
  const items: ContentItem[] = topics.filter((t) => t.status !== "ecarte").map((t) => {
    const article = (t.article_id && byId.get(t.article_id)) || null;
    if (t.article_id) linked.add(t.article_id);
    return {
      key: `t-${t.id}`, stage: stageOf(t, article), title: article?.title || t.title || t.keyword, keyword: t.keyword,
      plannedFor: t.planned_for, topic: t, article, updatedAt: article?.updated_at ?? t.created_at,
    };
  });
  for (const a of articles) {
    if (linked.has(a.id)) continue;
    items.push({ key: `a-${a.id}`, stage: stageOf(null, a), title: a.title, keyword: a.keyword, plannedFor: null, topic: null, article: a, updatedAt: a.updated_at });
  }
  return items.sort((x, y) => {
    if (x.plannedFor && y.plannedFor) return x.plannedFor.localeCompare(y.plannedFor);
    if (x.plannedFor || y.plannedFor) return x.plannedFor ? -1 : 1;
    return y.updatedAt.localeCompare(x.updatedAt);
  });
}

export type CalendarDay = { iso: string; inMonth: boolean };

/** Semaines (du lundi au dimanche) qui couvrent un mois ; `month` va de 0 (janvier) à 11. */
export function monthGrid(year: number, month: number): CalendarDay[][] {
  const first = new Date(Date.UTC(year, month, 1));
  const start = Date.UTC(year, month, 1 - ((first.getUTCDay() + 6) % 7));
  const weeks: CalendarDay[][] = [];
  for (let w = 0; w < 6; w++) {
    const days = Array.from({ length: 7 }, (_, d) => {
      const date = new Date(start + (w * 7 + d) * 86_400_000);
      return { iso: date.toISOString().slice(0, 10), inMonth: date.getUTCMonth() === month };
    });
    if (w > 0 && !days.some((d) => d.inMonth)) break;
    weeks.push(days);
  }
  return weeks;
}
