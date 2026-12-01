import { markdownToPortableText } from "./portable-text";

export type SanityFields = { title: string; slug: string; body: string; excerpt: string; metaTitle: string; metaDescription: string; cover: string; date: string };
/** Champ du plugin « internationalized-array » : une valeur par langue, `[{ _key: "fr", _type, value }]`. */
export type FieldKind = { i18n: true; memberType: string };
export type SanityConfig = { projectId: string; dataset: string; docType: string; urlPrefix: string; fields: SanityFields; language?: string; kinds?: Record<string, FieldKind>; extras?: string[]; dateKind?: "date" | "datetime"; mapped?: boolean; manualKinds?: Record<string, string> };
export type SanityCredentials = SanityConfig & { token: string; siteUrl: string };

export const DEFAULT_SANITY_FIELDS: SanityFields = { title: "title", slug: "slug", body: "body", excerpt: "excerpt", metaTitle: "", metaDescription: "", cover: "", date: "" };

const API_VERSION = "2024-01-01";

function mutateUrl(c: SanityCredentials, query = "") {
  return `https://${c.projectId}.api.sanity.io/v${API_VERSION}/data/mutate/${encodeURIComponent(c.dataset)}${query}`;
}

async function mutate(c: SanityCredentials, mutations: unknown[], query = "") {
  const res = await fetch(mutateUrl(c, query), {
    method: "POST",
    headers: { Authorization: `Bearer ${c.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ mutations }),
    signal: AbortSignal.timeout(20000),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: { description?: string }; message?: string };
  if (!res.ok) {
    const detail = data.error?.description ?? data.message ?? "";
    if (res.status === 401) throw new Error("Jeton refusé par Sanity. Vérifiez qu'il a le droit d'écrire (rôle Editor).");
    throw new Error(`Sanity a répondu ${res.status}${detail ? ` : ${detail}` : ""}`);
  }
  return data;
}

/** Vérifie le projet, le jeu de données et le droit d'écriture, sans rien créer (dry run). */
export async function countSanityDocs(c: SanityCredentials) {
  const q = await fetch(`https://${c.projectId}.api.sanity.io/v${API_VERSION}/data/query/${encodeURIComponent(c.dataset)}?query=${encodeURIComponent(`count(*[_type == "${c.docType}"])`)}`, {
    headers: { Authorization: `Bearer ${c.token}` },
    signal: AbortSignal.timeout(12000),
  });
  if (q.status === 401) throw new Error("Jeton refusé par Sanity.");
  if (!q.ok) throw new Error(`Projet ou jeu de données introuvable (Sanity a répondu ${q.status}).`);
  const { result } = (await q.json()) as { result: number };
  return result;
}

/** Lecture puis essai d'écriture à blanc (rien n'est créé). */
export async function testSanity(c: SanityCredentials) {
  const result = await countSanityDocs(c);
  await mutate(c, [{ createOrReplace: { _id: "drafts.tournure-test", _type: c.docType } }], "?dryRun=true");
  return result;
}

/** Envoie une image dans les assets Sanity et renvoie l'identifiant de l'asset. */
export async function uploadSanityAsset(c: SanityCredentials, file: { bytes: ArrayBuffer; mime: string; filename: string }) {
  const res = await fetch(`https://${c.projectId}.api.sanity.io/v${API_VERSION}/assets/images/${encodeURIComponent(c.dataset)}?filename=${encodeURIComponent(file.filename)}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${c.token}`, "Content-Type": file.mime },
    body: file.bytes,
    signal: AbortSignal.timeout(60000),
  });
  const data = (await res.json().catch(() => ({}))) as { document?: { _id: string }; error?: { description?: string }; message?: string };
  if (!res.ok || !data.document?._id) throw new Error(`Sanity a refusé l'image (${res.status})${data.error?.description ? ` : ${data.error.description}` : ""}`);
  return data.document._id;
}

const draftId = (id: string) => `drafts.${id}`;

/** Test d'écriture réel : crée un document brouillon vide puis le supprime. */
export async function sanityWriteTest(c: SanityCredentials) {
  const id = draftId(`tournure-test-${Date.now()}`);
  await mutate(c, [{ createOrReplace: { _id: id, _type: c.docType } }]);
  await mutate(c, [{ delete: { id } }]);
}

/** Crée ou met à jour un document Sanity. Brouillon = document « drafts. », publication = document publié. */
export async function upsertSanityDoc(
  c: SanityCredentials,
  post: { articleId: string; title: string; slug: string; markdown: string; cover?: { assetId: string; alt: string }; inlineAssets?: Record<string, string>; extra?: Record<string, unknown>; date?: string; excerpt?: string; metaTitle?: string; metaDescription?: string; status: "draft" | "publish" },
) {
  const id = `tournure-${post.articleId}`;
  const f = c.fields;
  const doc: Record<string, unknown> = { _type: c.docType };
  // Champ multilingue : une valeur par langue, dans le type exact que le schéma attend
  const wrap = (name: string, value: unknown) => {
    const k = c.kinds?.[name];
    return k?.i18n ? [{ _key: c.language || "fr", _type: k.memberType, value }] : value;
  };
  if (f.title) doc[f.title] = wrap(f.title, post.title);
  if (f.slug) doc[f.slug] = wrap(f.slug, { _type: "slug", current: post.slug });
  if (f.body) doc[f.body] = wrap(f.body, markdownToPortableText(post.markdown, post.inlineAssets ?? {}));
  if (f.cover && post.cover) doc[f.cover] = { _type: "image", asset: { _type: "reference", _ref: post.cover.assetId }, alt: post.cover.alt };
  if (f.excerpt && post.excerpt) doc[f.excerpt] = wrap(f.excerpt, post.excerpt);
  if (f.metaTitle && post.metaTitle) doc[f.metaTitle] = wrap(f.metaTitle, post.metaTitle);
  if (f.metaDescription && post.metaDescription) doc[f.metaDescription] = wrap(f.metaDescription, post.metaDescription);

  // Champs à choisir par article (catégorie, auteur…), et date de mise en ligne
  for (const [name, value] of Object.entries(post.extra ?? {})) if (c.extras?.includes(name)) doc[name] = value;
  if (f.date) {
    const day = post.date ?? new Date().toISOString().slice(0, 10);
    doc[f.date] = c.dateKind === "datetime" ? `${day}T08:00:00.000Z` : day;
  }

  // On ne remplace jamais tout le document : seuls les champs gérés par Tournure sont écrits, le reste
  // (catégorie choisie dans le Studio, FAQ, image sociale…) est conservé. Le type d'un document ne peut
  // pas changer : on ne l'écrit qu'à la création.
  const { _type, ...fieldsToSet } = doc;
  const write = (docId: string) => [{ createIfNotExists: { _id: docId, _type } }, { patch: { id: docId, set: fieldsToSet } }];
  // Changer le type d'un document n'est pas permis, même par suppression puis création dans la même
  // transaction : on supprime d'abord, puis on crée dans une seconde transaction.
  const recreate = async (docId: string) => {
    await mutate(c, [{ delete: { id: docId } }]);
    await mutate(c, [{ create: { _id: docId, _type, ...fieldsToSet } }]);
  };
  const send = async (docId: string, extra: unknown[] = []) => {
    // Un document créé plus tôt avec un autre type (par exemple « post ») : Sanity ne dit rien lors de
    // createIfNotExists, le contenu partirait dans un document invisible du Studio. On le recrée.
    const existing = await groq<string | null>(c, `*[_id == $id][0]._type`, { id: docId }).catch(() => null);
    const swap = async () => { await recreate(docId); if (extra.length) await mutate(c, extra); };
    if (existing && existing !== c.docType) { await swap(); return; }
    try { await mutate(c, [...write(docId), ...extra]); }
    catch (e) {
      if (e instanceof Error && /immutable|_type/i.test(e.message)) await swap();
      else throw e;
    }
  };
  if (post.status === "publish") await send(id, [{ delete: { id: draftId(id) } }]);
  else await send(draftId(id));
  const base = c.siteUrl.replace(/\/$/, "");
  const prefix = c.urlPrefix ? `/${c.urlPrefix.replace(/^\/|\/$/g, "")}` : "";
  return { id, link: base ? `${base}${prefix}/${post.slug}` : null, status: post.status };
}

// --- Détection du schéma à partir d'un document existant -------------------------------------

export type ValueKind = "string" | "date" | "datetime" | "slug" | "blocks" | "image" | "reference" | "other";
export type DetectedField = { name: string; kind: ValueKind; i18n?: { memberType: string } };
export type Detected = { fields: DetectedField[]; languages: string[] };

function kindOf(v: unknown): ValueKind {
  if (typeof v === "string") return /^\d{4}-\d{2}-\d{2}$/.test(v) ? "date" : /^\d{4}-\d{2}-\d{2}T/.test(v) ? "datetime" : "string";
  if (Array.isArray(v) && v.some((x) => x && typeof x === "object" && (x as { _type?: string })._type === "block")) return "blocks";
  if (v && typeof v === "object") {
    const t = (v as { _type?: string })._type;
    if (t === "slug") return "slug";
    if (t === "image") return "image";
    if (t === "reference") return "reference";
  }
  return "other";
}

const isI18nItem = (x: unknown): x is { _key: string; _type: string; value: unknown } => {
  const o = x as { _key?: unknown; _type?: unknown; value?: unknown } | null;
  return !!o && typeof o === "object" && typeof o._key === "string" && "value" in o && typeof o._type === "string" && /^internationalizedArray/i.test(o._type);
};

/** Lit les champs d'un document Sanity : leur type, et s'ils sont multilingues (plugin internationalized-array). */
export function detectFields(doc: Record<string, unknown>): Detected {
  const fields: DetectedField[] = [];
  const languages = new Set<string>();
  for (const [name, v] of Object.entries(doc)) {
    if (name.startsWith("_")) continue;
    if (Array.isArray(v) && v.length && v.every(isI18nItem)) {
      for (const item of v) languages.add(item._key);
      // Le type se lit sur la première langue renseignée : une langue vide ne dit rien du champ
      const filled = v.find((item) => (typeof item.value === "string" ? item.value.trim() : Array.isArray(item.value) ? item.value.length : item.value != null)) ?? v[0];
      fields.push({ name, kind: kindOf(filled.value), i18n: { memberType: v[0]._type } });
    } else fields.push({ name, kind: kindOf(v) });
  }
  return { fields, languages: [...languages] };
}

/** Fusionne la lecture de plusieurs articles : un champ est multilingue dès qu'un article le montre ainsi. */
export function mergeDetected(docs: Record<string, unknown>[]): Detected {
  const byName = new Map<string, DetectedField>();
  const languages = new Set<string>();
  for (const doc of docs) {
    const d = detectFields(doc);
    d.languages.forEach((l) => languages.add(l));
    for (const f of d.fields) {
      const known = byName.get(f.name);
      if (!known || (!known.i18n && f.i18n) || (known.kind === "other" && f.kind !== "other" && !known.i18n)) byName.set(f.name, f);
    }
  }
  return { fields: [...byName.values()], languages: [...languages] };
}

/** Propose quel champ de Sanity reçoit chaque contenu de Tournure, d'après les noms et les types détectés. */
export function guessFields(fields: DetectedField[]): Partial<SanityFields> {
  const find = (test: (f: DetectedField) => boolean) => fields.find(test)?.name;
  const named = (re: RegExp, kinds?: ValueKind[]) => (f: DetectedField) => re.test(f.name) && (!kinds || kinds.includes(f.kind));
  const meta = /meta|seo/i;
  return {
    title: find(named(/^(title|titre|name|nom)$/i)) ?? find((f) => /title|titre/i.test(f.name) && !meta.test(f.name) && f.kind === "string"),
    slug: find((f) => f.kind === "slug") ?? find(named(/slug/i)),
    body: find((f) => f.kind === "blocks" && /content|body|contenu|texte/i.test(f.name)) ?? find((f) => f.kind === "blocks")
      ?? find((f) => /^(content|body|contenu|texte)$/i.test(f.name) && f.kind !== "string"),
    excerpt: find((f) => !meta.test(f.name) && /^(excerpt|description|resume|résumé|summary|chapo|intro|extrait)$/i.test(f.name)),
    metaTitle: find((f) => meta.test(f.name) && /title|titre/i.test(f.name)),
    metaDescription: find((f) => meta.test(f.name) && /desc/i.test(f.name)),
    date: find((f) => (f.kind === "date" || f.kind === "datetime") && /date|publi/i.test(f.name)) ?? find((f) => f.kind === "date" || f.kind === "datetime"),
    cover: find((f) => f.kind === "image" && /main|cover|hero|featured|thumb|image/i.test(f.name) && !/social|og|open/i.test(f.name)) ?? find((f) => f.kind === "image" && !/social|og|open/i.test(f.name)),
  };
}

/** Pour les champs choisis : lesquels sont multilingues, et le type exact attendu par Sanity. */
export function kindsFor(mapping: Partial<SanityFields>, detected: Detected): Record<string, FieldKind> {
  const out: Record<string, FieldKind> = {};
  for (const name of Object.values(mapping)) {
    const f = name ? detected.fields.find((d) => d.name === name) : undefined;
    if (f?.i18n) out[f.name] = { i18n: true, memberType: f.i18n.memberType };
  }
  return out;
}

/** Cherche un article existant dans le jeu de données et en tire les champs (brouillons compris). */
export async function inspectSanity(c: Pick<SanityCredentials, "projectId" | "dataset" | "docType" | "token">): Promise<Detected> {
  const query = `*[_type == "${c.docType}" && !(_id match "tournure-*") && !(_id match "drafts.tournure-*")] | order(_updatedAt desc)[0...20]`;
  const res = await fetch(`https://${c.projectId}.api.sanity.io/v${API_VERSION}/data/query/${encodeURIComponent(c.dataset)}?perspective=raw&query=${encodeURIComponent(query)}`, {
    headers: { Authorization: `Bearer ${c.token}` },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Sanity a répondu ${res.status}`);
  const { result } = (await res.json()) as { result: Record<string, unknown>[] };
  // Les articles récents peuvent avoir le format multilingue quand les plus anciens sont en texte simple
  return mergeDetected(result ?? []);
}

/** Langue à utiliser : celle choisie, sinon le français s'il existe, sinon la première détectée. */
export const pickLanguage = (detected: Detected, chosen?: string) =>
  chosen?.trim() || (detected.languages.includes("fr") ? "fr" : detected.languages[0]) || "fr";

// --- Choix à faire par article : catégorie, auteur… ----------------------------------------------

export type ChoiceOption = { value: string; label: string };
export type Choice = { name: string; type: "reference" | "string"; options: ChoiceOption[] };

const FIELD_NAME = /^[A-Za-z_][A-Za-z0-9_]{0,59}$/;

async function groq<T>(c: Pick<SanityCredentials, "projectId" | "dataset" | "token">, query: string, params: Record<string, unknown> = {}) {
  const qs = new URLSearchParams({ query, perspective: "raw" });
  for (const [k, v] of Object.entries(params)) qs.set(`$${k}`, JSON.stringify(v));
  const res = await fetch(`https://${c.projectId}.api.sanity.io/v${API_VERSION}/data/query/${encodeURIComponent(c.dataset)}?${qs}`, {
    headers: { Authorization: `Bearer ${c.token}` },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Sanity a répondu ${res.status}`);
  return ((await res.json()) as { result: T }).result;
}

/** Valeur texte d'un champ, qu'il soit simple ou multilingue. */
const textOf = (v: unknown): string | null => {
  if (typeof v === "string") return v;
  if (Array.isArray(v) && v.every(isI18nItem)) {
    const first = (v.find((x) => x._key === "fr") ?? v[0])?.value;
    return typeof first === "string" ? first : null;
  }
  return null;
};

/**
 * Lit dans Sanity les valeurs possibles de chaque champ demandé : les documents liés pour une référence,
 * les valeurs déjà utilisées par les articles existants pour un champ texte (liste de choix).
 */
export async function listChoices(c: Pick<SanityCredentials, "projectId" | "dataset" | "docType" | "token">, names: string[]): Promise<Choice[]> {
  const fields = names.filter((n) => FIELD_NAME.test(n));
  if (!fields.length) return [];
  const docs = await groq<Record<string, unknown>[]>(c,
    `*[_type == "${c.docType}" && !(_id match "tournure-*") && !(_id match "drafts.tournure-*")][0...300]{ ${fields.map((n) => `"${n}": ${n}`).join(", ")} }`);
  const out: Choice[] = [];
  for (const name of fields) {
    const values = (docs ?? []).map((d) => d[name]).filter((v) => v != null);
    const refs = [...new Set(values.map((v) => (v && typeof v === "object" ? (v as { _ref?: string })._ref : undefined)).filter((r): r is string => !!r))];
    if (refs.length) {
      // Référence : on liste tous les documents du type visé, pas seulement ceux déjà utilisés
      const types = await groq<{ _type: string }[]>(c, `*[_id in $ids]{_type}`, { ids: refs });
      const rt = types?.[0]?._type;
      if (rt && FIELD_NAME.test(rt)) {
        const label = `coalesce(title[_key == "fr"][0].value, title, name[_key == "fr"][0].value, name, label[_key == "fr"][0].value, label)`;
        const list = await groq<{ _id: string; label: string | null }[]>(c, `*[_type == "${rt}" && !(_id in path("drafts.**"))] | order(_id)[0...100]{ _id, "label": ${label} }`);
        out.push({ name, type: "reference", options: (list ?? []).map((d) => ({ value: d._id, label: d.label || d._id })) });
        continue;
      }
    }
    const texts = [...new Set(values.map(textOf).filter((t): t is string => !!t && t.length <= 60))].sort();
    out.push({ name, type: "string", options: texts.slice(0, 30).map((t) => ({ value: t, label: t })) });
  }
  return out;
}

/** Types de documents présents dans le jeu de données (hors fichiers système), avec leur nombre. */
export async function listDocTypes(c: Pick<SanityCredentials, "projectId" | "dataset" | "token">): Promise<{ type: string; count: number }[]> {
  const types = await groq<string[]>(c, `array::unique(*[!(_id in path("_.**")) && !(_type match "sanity.*") && !(_type match "system.*")]._type)`);
  const valid = (types ?? []).filter((t) => FIELD_NAME.test(t)).slice(0, 25);
  if (!valid.length) return [];
  const counts = await groq<Record<string, number>>(c, `{ ${valid.map((t, i) => `"t${i}": count(*[_type == "${t}" && !(_id match "*tournure-*")])`).join(", ")} }`);
  return valid.map((type, i) => ({ type, count: counts?.[`t${i}`] ?? 0 })).filter((t) => t.count > 0).sort((a, b) => b.count - a.count);
}

/** Type multilingue saisi à la main : « internationalizedArrayString » ou « …Value » (le Studio donne le premier). */
export const memberTypeOf = (typeName: string) => (/Value$/.test(typeName.trim()) ? typeName.trim() : `${typeName.trim()}Value`);

/** Types saisis à la main (champ → type attendu par le schéma), à la place de ceux qui sont détectés. */
export function manualKinds(manual?: Record<string, string>): Record<string, FieldKind> {
  const out: Record<string, FieldKind> = {};
  for (const [name, type] of Object.entries(manual ?? {})) if (type?.trim() && /^internationalizedArray/i.test(type.trim())) out[name] = { i18n: true, memberType: memberTypeOf(type) };
  return out;
}

/**
 * Accorde la configuration aux champs réels des articles : un nom de champ introuvable est remplacé par
 * celui qui a été détecté (par exemple `body` → `content`), et les champs multilingues sont relus.
 */
export function reconcileConfig(c: SanityConfig, detected: Detected) {
  const names = new Set(detected.fields.map((f) => f.name));
  const guess = guessFields(detected.fields);
  const fields = { ...c.fields };
  let changed = false;
  for (const k of Object.keys(fields) as (keyof SanityFields)[]) {
    const current = fields[k];
    if (current && !names.has(current) && guess[k]) { fields[k] = guess[k]!; changed = true; }
    // Première fois : un champ non renseigné (date, image de couverture, meta…) reçoit celui qui a été détecté.
    // Ensuite, un champ laissé vide l'est volontairement.
    else if (!current && !c.mapped && guess[k]) { fields[k] = guess[k]!; changed = true; }
  }
  const kinds = { ...kindsFor(fields, detected), ...manualKinds(c.manualKinds) };
  const language = pickLanguage(detected, c.language);
  const dateKind: "date" | "datetime" = detected.fields.find((f) => f.name === fields.date)?.kind === "datetime" ? "datetime" : "date";
  const next: SanityConfig = { ...c, fields, kinds, language, dateKind, mapped: true };
  return { config: next, changed: changed || !c.mapped || JSON.stringify(kinds) !== JSON.stringify(c.kinds ?? {}) || language !== c.language };
}
