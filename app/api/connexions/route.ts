import { NextResponse } from "next/server";
import { api, dbError, fail } from "@/lib/api";
import { encrypt, encryptionConfigured } from "@/lib/crypto";
import { normalizeUrl } from "@/lib/fetch-page";
import { DEFAULT_SANITY_FIELDS, inspectSanity, kindsFor, manualKinds, pickLanguage, testSanity, type SanityCredentials, type SanityFields } from "@/lib/sanity";
import { publisherFor } from "@/lib/publishers";
import { connectionBody, type genericCmsBody, type sanityBody } from "@/lib/schemas";
import { testConnection } from "@/lib/wordpress";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { z } from "zod";

const ID = /^[a-z0-9-]{4,40}$/;
const NAME = /^[A-Za-z0-9_.-]{1,60}$/;
const FIELD = /^[A-Za-z_][A-Za-z0-9_]{0,59}$/;

type SanityBody = z.infer<typeof sanityBody>;
type GenericBody = z.infer<typeof genericCmsBody>;

async function saveGeneric(supabase: SupabaseClient, user: User, b: GenericBody) {
  let siteUrl = b.site_url.trim();
  if (b.kind !== "webhook") {
    try { siteUrl = normalizeUrl(b.site_url).origin; } catch { return fail(400, "Adresse du site invalide"); }
  }
  try {
    const result = await publisherFor(b.kind).test({ kind: b.kind, siteUrl, secret: b.secret.trim(), config: b.config });
    if (!result.ok) return fail(502, result.message);
  } catch (error) {
    return fail(502, error instanceof Error ? error.message : "Connexion impossible");
  }
  const { error } = await supabase.from("cms_connections").upsert({
    user_id: user.id,
    profile_id: b.profile_id,
    kind: b.kind,
    site_url: siteUrl,
    username: b.kind,
    secret_encrypted: encrypt(b.secret.trim()),
    publish_mode: b.publish_mode === "publish" ? "publish" : "draft",
    config: b.config ?? {},
  }, { onConflict: "profile_id,kind" });
  if (error) dbError(error, "connexions.publisher");
  return NextResponse.json({ ok: true, who: b.kind });
}

/** Teste puis enregistre une connexion Sanity pour un profil. */
async function saveSanity(supabase: SupabaseClient, user: User, b: SanityBody) {
  const projectId = b.project_id.trim().toLowerCase();
  const dataset = b.dataset?.trim() || "production";
  const docType = b.doc_type?.trim() || "post";
  if (!ID.test(projectId)) return fail(400, "Identifiant de projet Sanity invalide (lettres minuscules, chiffres et tirets)");
  if (!NAME.test(dataset)) return fail(400, "Nom du jeu de données invalide");
  if (!NAME.test(docType)) return fail(400, "Type de document invalide");

  const fields = { ...DEFAULT_SANITY_FIELDS } as SanityFields;
  for (const k of Object.keys(fields) as (keyof SanityFields)[]) {
    const v = b.fields?.[k];
    if (typeof v === "string") {
      if (v.trim() && !FIELD.test(v.trim())) return fail(400, `Nom de champ invalide : « ${v} »`);
      fields[k] = v.trim();
    }
  }
  if (!fields.title || !fields.body) return fail(400, "Les champs titre et contenu sont obligatoires");

  let siteUrl = "";
  if (b.site_url?.trim()) { try { siteUrl = normalizeUrl(b.site_url).origin; } catch { return fail(400, "Adresse du site invalide"); } }
  const creds: SanityCredentials = { projectId, dataset, docType, urlPrefix: (b.url_prefix ?? "").trim(), fields, token: b.token.trim(), siteUrl };
  let count: number;
  try { count = await testSanity(creds); } catch (e) { return fail(502, e instanceof Error ? e.message : "Connexion impossible"); }
  // Champs multilingues : on lit un article existant pour connaître le type exact attendu (échec toléré)
  let detectError = "";
  const detected = await inspectSanity(creds).catch((e) => { detectError = e instanceof Error ? e.message : "lecture impossible"; return { fields: [], languages: [] }; });
  // Types multilingues saisis à la main : champ de Tournure → nom du champ Sanity → type attendu
  const manual: Record<string, string> = {};
  for (const [key, type] of Object.entries(b.i18n_types ?? {})) {
    const name = (fields as Record<string, string>)[key];
    if (name && type.trim() && /^internationalizedArray[A-Za-z]*$/.test(type.trim().replace(/Value$/, ""))) manual[name] = type.trim();
  }
  const kinds = { ...kindsFor(fields, detected), ...manualKinds(manual) };
  const language = pickLanguage(detected, b.language);
  const FIELD_RE = /^[A-Za-z_][A-Za-z0-9_]{0,59}$/;
  const extras = (b.extras ?? []).filter((n) => FIELD_RE.test(n));
  const dateKind = detected.fields.find((f) => f.name === fields.date)?.kind === "datetime" ? "datetime" : "date";
  const { error } = await supabase.from("cms_connections").upsert({
    user_id: user.id, profile_id: b.profile_id, kind: "sanity", site_url: siteUrl, username: projectId,
    secret_encrypted: encrypt(creds.token), publish_mode: b.publish_mode === "publish" ? "publish" : "draft",
    config: { projectId, dataset, docType, urlPrefix: creds.urlPrefix, fields, language, kinds, extras, dateKind, mapped: true, manualKinds: manual },
  }, { onConflict: "profile_id,kind" });
  if (error) dbError(error, "connexions.sanity");
  return NextResponse.json({ ok: true, who: `${projectId} (${count} « ${docType} » existants)`, multilingual: Object.keys(kinds).length > 0, detectError, articlesFound: detected.fields.length > 0 });
}

/** Teste puis enregistre une connexion (WordPress ou Sanity) pour un profil. */
export const POST = api({ body: connectionBody, limit: ["connexions", 20, 3600] }, async ({ supabase, user, body }) => {
  if (!encryptionConfigured()) {
    return fail(500, "ENCRYPTION_KEY manquante dans .env.local : exécutez openssl rand -base64 32 avant d’enregistrer une connexion CMS.");
  }
  if ("project_id" in body) return saveSanity(supabase, user, body);
  if ("kind" in body) return saveGeneric(supabase, user, body);

  let siteUrl: string;
  try { siteUrl = normalizeUrl(body.site_url).origin; } catch { return fail(400, "Adresse du site invalide"); }

  let who: string;
  try { who = await testConnection({ siteUrl, username: body.username, appPassword: body.app_password }); } catch (e) {
    return fail(502, e instanceof Error ? e.message : "Connexion impossible");
  }
  const { error } = await supabase.from("cms_connections").upsert({
    user_id: user.id, profile_id: body.profile_id, kind: "wordpress", site_url: siteUrl, username: body.username,
    secret_encrypted: encrypt(body.app_password.replace(/\s+/g, "")), publish_mode: body.publish_mode === "publish" ? "publish" : "draft",
  }, { onConflict: "profile_id,kind" });
  if (error) dbError(error, "connexions.wordpress");
  return NextResponse.json({ ok: true, who });
});
