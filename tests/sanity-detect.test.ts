import { describe, expect, it } from "vitest";
import { detectFields, guessFields, kindsFor, pickLanguage, reconcileConfig, upsertSanityDoc, type SanityConfig } from "../lib/sanity";

// Un document tel que le plugin internationalized-array l'enregistre
const sample = {
  _id: "abc", _type: "post",
  title: [{ _key: "fr", _type: "internationalizedArrayStringValue", value: "Titre" }, { _key: "en", _type: "internationalizedArrayStringValue", value: "Title" }],
  slug: { _type: "slug", current: "titre" },
  content: [{ _key: "fr", _type: "internationalizedArrayBlockContentValue", value: [{ _type: "block", children: [] }] }],
  mainImage: { _type: "image", asset: { _ref: "image-1" } },
  metaTitle: [{ _key: "fr", _type: "internationalizedArrayStringValue", value: "M" }],
  metaDescription: [{ _key: "fr", _type: "internationalizedArrayTextValue", value: "D" }],
  ogImage: { _type: "image" },
  date: "2026-10-17",
};

describe("détection d'un schéma Sanity multilingue", () => {
  const detected = detectFields(sample);

  it("repère les champs multilingues, leur type exact et les langues", () => {
    expect(detected.languages.sort()).toEqual(["en", "fr"]);
    expect(detected.fields.find((f) => f.name === "title")?.i18n?.memberType).toBe("internationalizedArrayStringValue");
    expect(detected.fields.find((f) => f.name === "content")).toMatchObject({ kind: "blocks", i18n: { memberType: "internationalizedArrayBlockContentValue" } });
    expect(detected.fields.find((f) => f.name === "slug")).toMatchObject({ kind: "slug" });
  });

  it("propose les champs de Tournure sans prendre l'image sociale pour l'image à la une", () => {
    expect(guessFields(detected.fields)).toMatchObject({ title: "title", slug: "slug", body: "content", metaTitle: "metaTitle", metaDescription: "metaDescription", cover: "mainImage" });
  });

  it("choisit le français quand il existe", () => {
    expect(pickLanguage(detected)).toBe("fr");
    expect(pickLanguage({ fields: [], languages: ["en"] })).toBe("en");
  });

  it("envoie chaque champ multilingue sous la forme [{ _key, _type, value }]", async () => {
    const mapping = guessFields(detected.fields);
    const sent: unknown[] = [];
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async (_u: unknown, init?: RequestInit) => { if (init?.body) sent.push(JSON.parse(String(init.body))); return new Response("{}", { status: 200 }); }) as typeof fetch;
    try {
      await upsertSanityDoc(
        { projectId: "abcd1234", dataset: "production", docType: "post", urlPrefix: "", siteUrl: "", token: "t", language: "fr",
          fields: { title: "title", slug: "slug", body: "content", excerpt: "", metaTitle: "metaTitle", metaDescription: "metaDescription", cover: "mainImage", date: "" },
          kinds: kindsFor(mapping, detected) },
        { articleId: "1", title: "Mon titre", slug: "mon-titre", markdown: "## H\n\nTexte", metaTitle: "Mt", metaDescription: "Md", status: "draft" },
      );
    } finally { globalThis.fetch = realFetch; }
    const mutations = (sent[0] as { mutations: { createIfNotExists?: unknown; patch?: { set: Record<string, unknown> } }[] }).mutations;
    expect(mutations[0].createIfNotExists).toBeDefined();
    const doc = mutations[1].patch!.set;
    expect(doc.title).toEqual([{ _key: "fr", _type: "internationalizedArrayStringValue", value: "Mon titre" }]);
    expect(doc.slug).toEqual({ _type: "slug", current: "mon-titre" });
    expect((doc.content as { value: unknown[] }[])[0]).toMatchObject({ _key: "fr", _type: "internationalizedArrayBlockContentValue" });
    expect(doc.metaDescription).toEqual([{ _key: "fr", _type: "internationalizedArrayTextValue", value: "Md" }]);
  });
});

describe("choix lus dans Sanity", () => {
  const withFetch = async (fn: () => Promise<void>, handler: (q: string) => unknown) => {
    const real = globalThis.fetch;
    globalThis.fetch = (async (url: string) => {
      const q = new URL(url).searchParams.get("query") ?? "";
      return new Response(JSON.stringify({ result: handler(q) }), { status: 200 });
    }) as typeof fetch;
    try { await fn(); } finally { globalThis.fetch = real; }
  };
  const creds = { projectId: "abcd1234", dataset: "production", docType: "post", token: "t" };

  it("liste les valeurs déjà utilisées pour un champ texte, multilingue ou non", async () => {
    const { listChoices } = await import("../lib/sanity");
    await withFetch(async () => {
      const out = await listChoices(creds, ["category"]);
      expect(out).toEqual([{ name: "category", type: "string", options: [{ value: "Guides", label: "Guides" }, { value: "Comparatifs", label: "Comparatifs" }].sort((a, b) => a.value.localeCompare(b.value)) }]);
    }, () => [{ category: "Guides" }, { category: "Comparatifs" }, { category: "Guides" }, { category: [{ _key: "fr", _type: "internationalizedArrayStringValue", value: "Guides" }] }]);
  });

  it("liste tous les documents du type visé pour une référence", async () => {
    const { listChoices } = await import("../lib/sanity");
    await withFetch(async () => {
      const out = await listChoices(creds, ["author"]);
      expect(out[0]).toMatchObject({ name: "author", type: "reference", options: [{ value: "a1", label: "Marie" }, { value: "a2", label: "Paul" }] });
    }, (q) => q.includes("_id in $ids") ? [{ _type: "author" }] : q.includes('_type == "author"') ? [{ _id: "a1", label: "Marie" }, { _id: "a2", label: "Paul" }] : [{ author: { _ref: "a1" } }]);
  });

  it("ignore un nom de champ dangereux", async () => {
    const { listChoices } = await import("../lib/sanity");
    expect(await listChoices(creds, ['x"] | order(_id)[0]{"y']) ).toEqual([]);
  });

  it("n'écrit la date et les choix que pour les champs prévus", async () => {
    const sent: { mutations: { patch?: { set: Record<string, unknown> } }[] }[] = [];
    const real = globalThis.fetch;
    globalThis.fetch = (async (_u: unknown, init?: RequestInit) => { if (init?.body) sent.push(JSON.parse(String(init.body))); return new Response("{}", { status: 200 }); }) as typeof fetch;
    try {
      await upsertSanityDoc(
        { ...creds, urlPrefix: "", siteUrl: "", language: "fr", extras: ["category"], dateKind: "date",
          fields: { title: "title", slug: "", body: "content", excerpt: "", metaTitle: "", metaDescription: "", cover: "", date: "date" } },
        { articleId: "1", title: "T", slug: "t", markdown: "Texte", date: "2026-11-02", extra: { category: "Guides", intrus: "x" }, status: "draft" },
      );
    } finally { globalThis.fetch = real; }
    const set = sent[0].mutations[1].patch!.set;
    expect(set.category).toBe("Guides");
    expect(set.intrus).toBeUndefined();
    expect(set.date).toBe("2026-11-02");
  });
});

describe("ancien document d'un autre type", () => {
  it("ne réécrit jamais _type dans le patch, et recrée le document si Sanity refuse le changement de type", async () => {
    const sent: { mutations: Record<string, unknown>[] }[] = [];
    const real = globalThis.fetch;
    globalThis.fetch = (async (_u: unknown, init?: RequestInit) => {
      if (!init?.body) return new Response(JSON.stringify({ result: null }), { status: 200 });
      const body = JSON.parse(String(init.body));
      sent.push(body);
      if (sent.length === 1) return new Response(JSON.stringify({ error: { description: 'transaction failed: immutable attribute "_type" may not be modified' } }), { status: 400 });
      return new Response("{}", { status: 200 });
    }) as typeof fetch;
    try {
      await upsertSanityDoc(
        { projectId: "abcd1234", dataset: "production", docType: "article", urlPrefix: "", siteUrl: "", token: "t",
          fields: { title: "title", slug: "", body: "content", excerpt: "", metaTitle: "", metaDescription: "", cover: "", date: "" } },
        { articleId: "1", title: "T", slug: "t", markdown: "Texte", status: "draft" },
      );
    } finally { globalThis.fetch = real; }
    const firstSet = (sent[0].mutations[1] as { patch: { set: Record<string, unknown> } }).patch.set;
    expect("_type" in firstSet).toBe(false);
    // Suppression puis création dans deux transactions séparées
    expect(sent).toHaveLength(3);
    expect(Object.keys(sent[1].mutations[0])).toEqual(["delete"]);
    expect(sent[2].mutations[0]).toMatchObject({ create: { _id: "drafts.tournure-1", _type: "article", title: "T" } });
  });
});

describe("document existant d'un autre type", () => {
  it("le recrée avec le bon type avant d'écrire, sans attendre une erreur de Sanity", async () => {
    const sent: { mutations: Record<string, unknown>[] }[] = [];
    const real = globalThis.fetch;
    globalThis.fetch = (async (url: string, init?: RequestInit) => {
      if (!init?.body) return new Response(JSON.stringify({ result: new URL(url).searchParams.get("query")?.includes("_type") ? "post" : null }), { status: 200 });
      sent.push(JSON.parse(String(init.body)));
      return new Response("{}", { status: 200 });
    }) as typeof fetch;
    try {
      await upsertSanityDoc(
        { projectId: "abcd1234", dataset: "production", docType: "article", urlPrefix: "", siteUrl: "", token: "t",
          fields: { title: "title", slug: "slug", body: "content", excerpt: "", metaTitle: "", metaDescription: "", cover: "", date: "" } },
        { articleId: "1", title: "Mon titre", slug: "mon-titre", markdown: "Texte", status: "draft" },
      );
    } finally { globalThis.fetch = real; }
    expect(sent).toHaveLength(2);
    expect(sent[0].mutations).toEqual([{ delete: { id: "drafts.tournure-1" } }]);
    expect(sent[1].mutations[0]).toMatchObject({ create: { _id: "drafts.tournure-1", _type: "article", title: "Mon titre" } });
  });
});

describe("champ multilingue dont la première langue est vide", () => {
  it("lit le type sur la première langue renseignée et reconnaît le contenu", () => {
    const d = detectFields({
      _type: "post",
      title: [{ _key: "en", _type: "internationalizedArrayStringValue", value: "" }, { _key: "fr", _type: "internationalizedArrayStringValue", value: "Titre" }],
      content: [{ _key: "en", _type: "internationalizedArrayBlockContentValue", value: [] }, { _key: "fr", _type: "internationalizedArrayBlockContentValue", value: [{ _type: "block", children: [] }] }],
      slug: [{ _key: "fr", _type: "internationalizedArraySlugValue", value: { _type: "slug", current: "titre" } }],
    });
    expect(d.fields.find((f) => f.name === "content")).toMatchObject({ kind: "blocks", i18n: { memberType: "internationalizedArrayBlockContentValue" } });
    expect(guessFields(d.fields)).toMatchObject({ title: "title", body: "content", slug: "slug" });
  });

  it("propose quand même le champ « content » s'il n'a aucune langue renseignée", () => {
    const d = detectFields({ _type: "post", content: [{ _key: "fr", _type: "internationalizedArrayBlockContentValue", value: [] }] });
    expect(guessFields(d.fields).body).toBe("content");
  });
});

describe("reconcileConfig", () => {
  const detected = detectFields({
    _type: "article", title: "T", slug: { _type: "slug", current: "t" }, content: [{ _type: "block", children: [] }],
    coverImage: { _type: "image" }, excerpt: "E", publishedAt: "2026-10-17T18:09:00.000Z",
  });
  const base: SanityConfig = { projectId: "abcd1234", dataset: "production", docType: "article", urlPrefix: "", fields: { title: "title", slug: "slug", body: "body", excerpt: "excerpt", metaTitle: "", metaDescription: "", cover: "", date: "" } };

  it("remplace un champ introuvable par celui qui a été détecté, sans toucher aux champs corrects", () => {
    const { config, changed } = reconcileConfig(base, detected);
    expect(changed).toBe(true);
    expect(config.fields).toMatchObject({ title: "title", slug: "slug", body: "content", excerpt: "excerpt" });
  });

  it("ne change rien quand la configuration est déjà juste", () => {
    const first = reconcileConfig(base, detected).config;
    expect(reconcileConfig(first, detected).changed).toBe(false);
  });

  it("à la première réconciliation, remplit la date et l'image de couverture non renseignées", () => {
    const { config } = reconcileConfig(base, detected);
    expect(config.fields).toMatchObject({ date: "publishedAt", cover: "coverImage" });
    expect(config.dateKind).toBe("datetime");
    expect(config.mapped).toBe(true);
  });

  it("ensuite, un champ laissé vide l'est volontairement", () => {
    const { config } = reconcileConfig({ ...base, mapped: true }, detected);
    expect(config.fields.date).toBe("");
    expect(config.fields.cover).toBe("");
  });
});

describe("plusieurs articles et types saisis à la main", () => {
  it("reconnaît un champ multilingue dès qu'un article récent le montre ainsi, même si le plus complet est en texte simple", async () => {
    const { mergeDetected } = await import("../lib/sanity");
    const legacy = { _type: "post", title: "Ancien titre", slug: { _type: "slug", current: "a" }, content: [{ _type: "block", children: [] }], extra: "x", extra2: "y" };
    const recent = {
      _type: "post",
      title: [{ _key: "fr", _type: "internationalizedArrayStringValue", value: "Titre" }],
      slug: [{ _key: "fr", _type: "internationalizedArraySlugValue", value: { _type: "slug", current: "t" } }],
      content: [{ _key: "fr", _type: "internationalizedArrayBlockContentValue", value: [{ _type: "block", children: [] }] }],
    };
    const merged = mergeDetected([legacy, recent]);
    expect(merged.fields.find((f) => f.name === "title")?.i18n?.memberType).toBe("internationalizedArrayStringValue");
    expect(merged.fields.find((f) => f.name === "slug")).toMatchObject({ kind: "slug", i18n: { memberType: "internationalizedArraySlugValue" } });
    expect(merged.fields.find((f) => f.name === "content")?.kind).toBe("blocks");
    expect(merged.fields.find((f) => f.name === "extra")).toBeDefined();
  });

  it("accepte le type attendu avec ou sans « Value » et ignore ce qui n'est pas un type multilingue", async () => {
    const { manualKinds, memberTypeOf } = await import("../lib/sanity");
    expect(memberTypeOf("internationalizedArrayString")).toBe("internationalizedArrayStringValue");
    expect(memberTypeOf("internationalizedArrayStringValue")).toBe("internationalizedArrayStringValue");
    expect(manualKinds({ title: "internationalizedArrayString", slug: "", content: "string" })).toEqual({ title: { i18n: true, memberType: "internationalizedArrayStringValue" } });
  });

  it("conserve les types saisis à la main quand la configuration est réconciliée", async () => {
    const detected = detectFields({ _type: "post", title: "Ancien", slug: { _type: "slug", current: "a" }, content: [{ _type: "block", children: [] }] });
    const cfg: SanityConfig = { projectId: "abcd1234", dataset: "production", docType: "post", urlPrefix: "", mapped: true,
      fields: { title: "title", slug: "slug", body: "content", excerpt: "", metaTitle: "", metaDescription: "", cover: "", date: "" },
      manualKinds: { title: "internationalizedArrayString", slug: "internationalizedArraySlug" } };
    const { config } = reconcileConfig(cfg, detected);
    expect(config.kinds).toEqual({
      title: { i18n: true, memberType: "internationalizedArrayStringValue" },
      slug: { i18n: true, memberType: "internationalizedArraySlugValue" },
    });
  });
});
