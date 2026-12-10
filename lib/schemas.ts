import { z } from "zod";
import { uuid } from "./api";

export const intent = z.enum(["informer", "comparer", "acheter"]);
const text = (max: number) => z.string().trim().min(1, "ne peut pas être vide").max(max, `${max} caractères au maximum`);
const optText = (max: number) => z.string().max(max, `${max} caractères au maximum`).optional();

export const outlineItem = z.object({ level: z.union([z.literal(2), z.literal(3)]), text: text(200) });

export const planBody = z.object({
  profile_id: uuid, keyword: text(120), intent, length: z.number().int().min(300).max(6000),
  brief: z.string().max(8000).optional(),
});

export const jobBody = z.object({
  profile_id: uuid,
  action: z.enum(["create", "retry", "cancel"]).default("create"),
  kind: z.enum(["produce", "publish"]).default("publish"),
  article_id: uuid.optional(),
  topic_id: uuid.optional(),
  job_id: uuid.optional(),
  scheduled_for: z.string().datetime({ offset: true }).optional(),
});

export const indexBody = z.object({
  profile_id: uuid,
  action: z.enum(["reindex", "suggest"]).default("reindex"),
  markdown: z.string().max(300_000).optional(),
  keyword: z.string().max(200).optional(),
});

export const serpBody = z.object({
  profile_id: uuid,
  keyword: text(120),
  language: z.enum(["fr", "en"]).optional(),
  country: z.string().trim().min(2).max(8).optional(),
});

export const factInput = z.object({
  id: z.string().max(40),
  text: z.string().max(400),
  url: z.string().max(500),
  date: z.string().max(20),
  origin: z.enum(["brand", "web"]),
  status: z.enum(["pending", "approved", "rejected"]),
});

export const writeBody = planBody.extend({
  title: text(200),
  outline: z.array(outlineItem).min(1, "le plan est vide").max(60),
  meta_title: optText(200), meta_description: optText(400),
  facts: z.array(factInput).max(20).optional(),
  citation: z.enum(["inline", "section"]).optional(),
  geo: z.boolean().optional(),
  content_type: z.enum(["blog", "howto", "listicle", "comparison", "review", "service", "local", "faq"]).optional(),
});

export const rewriteBody = z.object({ profile_id: uuid, passage: text(4000), context: optText(8000) });

export const optimiseBody = z.object({
  profile_id: uuid,
  markdown: z.string().max(300_000),
  language: z.enum(["fr", "en"]),
  terms: z.array(z.object({
    term: z.string().trim().min(1).max(80),
    min: z.number().int().min(0).max(50),
    max: z.number().int().min(1).max(80),
    count: z.number().int().min(0).max(500),
    status: z.enum(["missing", "under", "ok", "over"]),
  })).max(20),
});

export const articlePatch = z.object({
  title: text(300), content_md: z.string().max(300_000), meta_title: z.string().max(200).nullable(),
  meta_description: z.string().max(400).nullable(),
  status: z.enum(["brouillon", "brouillon_cms", "planifie", "publie"]),
  seo_score: z.number().int().min(0).max(100).nullable(), word_count: z.number().int().min(0).max(200_000),
}).partial();

export const publishBody = z.object({
  status: z.enum(["draft", "publish"]).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  schedule: z.boolean().optional(),
  categories: z.array(z.number().int()).max(50).optional(),
  tags: z.array(z.number().int()).max(50).optional(),
  new_tags: z.array(z.string()).max(20).optional(),
  // Sanity : valeur choisie pour chaque champ à renseigner (catégorie, auteur…)
  sanity: z.record(z.string().max(60), z.object({ type: z.enum(["reference", "string"]), value: z.string().max(200) })).optional(),
});

const publishMode = z.enum(["draft", "publish"]).optional();
export const wordpressBody = z.object({
  profile_id: uuid, site_url: text(300), username: text(100), app_password: text(200), publish_mode: publishMode,
});
export const sanityBody = z.object({
  kind: z.literal("sanity"), profile_id: uuid, site_url: optText(300), project_id: text(40), dataset: optText(60), token: text(500),
  doc_type: optText(60), url_prefix: optText(100), language: optText(10), extras: z.array(z.string().max(60)).max(12).optional(), i18n_types: z.record(z.string().max(60), z.string().max(100)).optional(), fields: z.record(z.string(), z.string().max(60)).optional(), publish_mode: publishMode,
});
export const genericCmsBody = z.object({
  kind: z.enum(["ghost", "webhook", "webflow", "shopify", "wix"]),
  profile_id: uuid,
  site_url: text(300),
  secret: text(500),
  publish_mode: publishMode,
  config: z.record(z.string().max(40), z.string().max(200)).optional(),
});
export const connectionBody = z.union([sanityBody, genericCmsBody, wordpressBody]);

export const urlBody = z.object({ url: text(2000) });
export const profileBody = z.record(z.string(), z.unknown());

export const topicPatch = z.object({
  status: z.enum(["propose", "valide", "ecarte", "publie"]).optional(),
  keyword: z.string().trim().min(1).max(120).optional(),
  title: z.string().trim().max(200).optional(),
  intent: intent.optional(),
  planned_for: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});
export const topicCreate = z.object({
  profile_id: uuid, keyword: text(120), intent: intent.optional(), planned_for: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});
export const suggestionsBody = z.object({
  profile_id: uuid,
  keywords: z.array(z.string().max(120)).max(20).optional(),
  per_week: z.number().min(1).max(5).optional(),
  weeks: z.number().min(1).max(8).optional(),
});
export const produceBody = z.object({ topic_id: uuid });
export const joinBody = z.object({ token: text(200) });
export const gscPatch = z.object({ property: text(300) });

export const imageBody = z.object({
  kind: z.enum(["cover", "inline"]).optional(),
  section: z.string().trim().max(300).optional(),
  instruction: z.string().trim().max(400).optional(),
});
export const imagePatch = z.object({ selected: z.boolean().optional(), alt: z.string().trim().max(200).optional() });

export const sanityProbeBody = z.object({ project_id: text(40), dataset: optText(60), token: text(500), doc_type: optText(60), mapped: z.array(z.string().max(60)).max(20).optional() });

export const analyseBody = z.object({ profile_id: uuid, competitors: z.array(z.string().trim().min(1).max(300)).max(3) });
export const opportunityPatch = z.object({ status: z.enum(["nouveau", "ecarte"]) });

export const inviteBody = z.object({ email: z.string().trim().toLowerCase().email("adresse e-mail invalide").max(200).optional() });

export const socialBody = z.object({
  networks: z.array(z.enum(["linkedin", "instagram", "facebook", "x"])).min(1, "choisissez au moins un réseau").max(4),
  instruction: z.string().trim().max(300).optional(),
});
export const socialPatch = z.object({ content: z.string().max(6000) });

const personName = (label: string) => z.string().trim().max(80, `${label} : 80 caractères au maximum`);
export const accountProfileBody = z.object({
  first_name: personName("prénom"),
  last_name: personName("nom"),
  phone: z.string().trim().max(20, "20 caractères au maximum").regex(/^(\+?[0-9][0-9 .()-]{5,19})?$/, "numéro invalide, par exemple +33 6 12 34 56 78"),
});
export const aiModelBody = z.object({ ai_model: z.string().trim().max(100).nullable() });
export const accountEmailBody = z.object({ email: z.string().trim().toLowerCase().email("adresse e-mail invalide").max(200) });
