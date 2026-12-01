import { describe, expect, it } from "vitest";
import { monthGrid, toContentItems, type ArticleRow } from "../lib/content";
import type { StrategyTopic } from "../lib/types";

const topic = (o: Partial<StrategyTopic>): StrategyTopic => ({
  id: "t1", profile_id: "p", keyword: "thé matcha", title: "", reason: "", intent: "informer", source: "ia",
  planned_for: null, status: "propose", article_id: null, created_at: "2026-01-01T00:00:00Z", ...o,
});
const article = (o: Partial<ArticleRow>): ArticleRow => ({
  id: "a1", title: "Le thé matcha", keyword: "thé matcha", status: "brouillon", seo_score: 80, word_count: 1500,
  updated_at: "2026-02-01T00:00:00Z", published_url: null, ...o,
});

describe("toContentItems", () => {
  it("donne une seule ligne à un sujet et à son article, l'étape suivant l'article", () => {
    const items = toContentItems([topic({ status: "pret", article_id: "a1" })], [article({ status: "brouillon_cms" })]);
    expect(items).toHaveLength(1);
    expect(items[0].stage).toBe("cms");
    expect(items[0].title).toBe("Le thé matcha");
  });

  it("garde l'étape du sujet tant qu'il n'est pas rédigé", () => {
    expect(toContentItems([topic({ status: "propose" })], [])[0].stage).toBe("idee");
    expect(toContentItems([topic({ status: "valide" })], [])[0].stage).toBe("accepte");
    expect(toContentItems([topic({ status: "en_redaction" })], [])[0].stage).toBe("redaction");
    expect(toContentItems([topic({ status: "echec" })], [])[0].stage).toBe("echec");
  });

  it("ajoute les articles écrits sans sujet", () => {
    const items = toContentItems([], [article({ id: "a2", status: "publie" })]);
    expect(items).toEqual([expect.objectContaining({ key: "a-a2", stage: "publie", topic: null })]);
  });

  it("traite un sujet prêt dont l'article n'est pas chargé comme à relire, et un sujet envoyé comme dans le CMS", () => {
    expect(toContentItems([topic({ status: "pret", article_id: "zz" })], [])[0].stage).toBe("relire");
    expect(toContentItems([topic({ status: "publie", article_id: "zz" })], [])[0].stage).toBe("cms");
  });

  it("ignore les sujets écartés", () => {
    expect(toContentItems([topic({ status: "ecarte" })], [])).toHaveLength(0);
  });

  it("trie les lignes datées par date, puis les autres par modification récente", () => {
    const items = toContentItems(
      [topic({ id: "b", planned_for: "2026-03-10" }), topic({ id: "a", planned_for: "2026-03-02" }), topic({ id: "c", created_at: "2026-01-05T00:00:00Z" })],
      [article({ id: "x", updated_at: "2026-02-01T00:00:00Z" })],
    );
    expect(items.map((i) => i.key)).toEqual(["t-a", "t-b", "a-x", "t-c"]);
  });
});

describe("monthGrid", () => {
  it("commence au lundi et finit au dimanche, avec les jours des mois voisins", () => {
    const weeks = monthGrid(2026, 2); // mars 2026 : le 1er est un dimanche
    expect(weeks[0][0]).toEqual({ iso: "2026-02-23", inMonth: false });
    expect(weeks[0][6]).toEqual({ iso: "2026-03-01", inMonth: true });
    expect(weeks).toHaveLength(6);
    expect(weeks.at(-1)![6].iso).toBe("2026-04-05");
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  it("n'ajoute pas de semaine entièrement hors du mois", () => {
    const weeks = monthGrid(2026, 1); // février 2026 : 4 semaines pleines, du lundi 26/01 au dimanche 01/03
    expect(weeks).toHaveLength(5);
    expect(weeks[0][0].iso).toBe("2026-01-26");
    expect(weeks.at(-1)![6].iso).toBe("2026-03-01");
  });
});
