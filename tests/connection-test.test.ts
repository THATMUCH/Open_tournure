import { describe, expect, it } from "vitest";
import { testSanityConnection } from "../lib/connection-test";

const creds = {
  projectId: "abcd1234", dataset: "production", docType: "post", urlPrefix: "", siteUrl: "", token: "t", language: "fr",
  fields: { title: "title", slug: "slug", body: "content", excerpt: "", metaTitle: "", metaDescription: "", cover: "", date: "" },
  kinds: { title: { i18n: true as const, memberType: "internationalizedArrayStringValue" } },
};

/** Faux Sanity : répond aux requêtes de lecture, aux écritures et au test d'écriture à blanc. */
function fakeSanity(opts: { writeStatus?: number; docs?: unknown[] } = {}) {
  const real = globalThis.fetch;
  globalThis.fetch = (async (url: string) => {
    const u = new URL(url);
    if (u.pathname.includes("/data/mutate/")) {
      return opts.writeStatus && opts.writeStatus !== 200
        ? new Response(JSON.stringify({ error: { description: "Insufficient permissions" } }), { status: opts.writeStatus })
        : new Response("{}", { status: 200 });
    }
    const q = u.searchParams.get("query") ?? "";
    return new Response(JSON.stringify({ result: q.startsWith("count(") ? 12 : opts.docs ?? [] }), { status: 200 });
  }) as typeof fetch;
  return () => { globalThis.fetch = real; };
}

describe("testSanityConnection", () => {
  it("valide la lecture, l'écriture réelle et les champs", async () => {
    const restore = fakeSanity({ docs: [{ _id: "a", title: [{ _key: "fr", _type: "internationalizedArrayStringValue", value: "T" }], slug: { _type: "slug", current: "t" }, content: [{ _type: "block" }] }] });
    try {
      const steps = await testSanityConnection(creds);
      expect(steps.map((s) => s.ok)).toEqual([true, true, true, true, true]);
      expect(steps.find((s) => s.label === "Champs lus dans vos articles")?.detail).toContain("title (multilingue)");
      expect(steps.find((s) => s.label === "Champs multilingues")?.detail).toContain("title");
    } finally { restore(); }
  });

  it("s'arrête et explique quand le jeton ne peut pas écrire", async () => {
    const restore = fakeSanity({ writeStatus: 403 });
    try {
      const steps = await testSanityConnection(creds);
      const write = steps.find((s) => s.label.startsWith("Écriture"));
      expect(write?.ok).toBe(false);
      expect(steps).toHaveLength(2);
    } finally { restore(); }
  });

  it("associe automatiquement le champ de contenu réel quand le nom par défaut n'existe pas", async () => {
    const restore = fakeSanity({ docs: [{ _id: "a", title: "T", slug: { _type: "slug", current: "t" }, body: [{ _type: "block" }] }] });
    try {
      const steps = await testSanityConnection(creds);
      const fieldsStep = steps.find((s) => s.label.startsWith("Champs titre"));
      expect(fieldsStep).toMatchObject({ ok: true, fix: {} });
      expect(fieldsStep?.detail).toContain("content → body");
    } finally { restore(); }
  });

  it("signale un champ introuvable quand aucun équivalent n'existe", async () => {
    const restore = fakeSanity({ docs: [{ _id: "a", title: "T", content: "du texte simple" }] });
    try {
      const steps = await testSanityConnection(creds);
      const fieldsStep = steps.find((s) => s.label.startsWith("Champs titre"));
      expect(fieldsStep).toMatchObject({ ok: false, warn: true });
      expect(fieldsStep?.detail).toContain("slug");
    } finally { restore(); }
  });
});

describe("type de document introuvable", () => {
  it("propose les types réellement présents dans le jeu de données", async () => {
    const real = globalThis.fetch;
    globalThis.fetch = (async (url: string) => {
      const u = new URL(url);
      if (u.pathname.includes("/data/mutate/")) return new Response("{}", { status: 200 });
      const q = u.searchParams.get("query") ?? "";
      const result = q.startsWith("count(") ? 1
        : q.startsWith("array::unique") ? ["post", "article", "author"]
        : q.startsWith("{") ? { t0: 0, t1: 24, t2: 3 }
        : [];
      return new Response(JSON.stringify({ result }), { status: 200 });
    }) as typeof fetch;
    try {
      const steps = await testSanityConnection(creds);
      const fields = steps.find((s) => s.label.startsWith("Champs"));
      expect(fields?.ok).toBe(false);
      expect(fields?.detail).toContain("article (24)");
      expect(fields?.detail).toContain("author (3)");
      expect(fields?.detail).not.toContain("post (");
      expect(fields?.fix).toEqual({ docType: "article" });
    } finally { globalThis.fetch = real; }
  });
});
