import { NextResponse } from "next/server";
import { api, dbError, fail } from "@/lib/api";
import { decrypt } from "@/lib/crypto";
import { guessFields, inspectSanity, kindsFor, manualKinds, pickLanguage, type SanityConfig, type SanityFields } from "@/lib/sanity";
import { z } from "zod";

const NAME = /^[A-Za-z0-9_.-]{1,60}$/;
const body = z.object({ doc_type: z.string().max(60).optional() });
const KEYS = ["title", "slug", "body", "excerpt", "metaTitle", "metaDescription", "cover", "date"] as const;

/**
 * Applique à une connexion Sanity le type de document choisi et les champs détectés dans vos articles,
 * sans ressaisir le jeton.
 */
export const POST = api({ body, limit: ["champs-sanity", 30, 3600] }, async ({ supabase, body: b, params }) => {
  const { data: conn } = await supabase.from("cms_connections").select("secret_encrypted,config").eq("id", params.id).eq("kind", "sanity").maybeSingle<{ secret_encrypted: string; config: SanityConfig }>();
  if (!conn) return fail(404, "Connexion Sanity introuvable");
  const docType = b.doc_type?.trim() || conn.config.docType;
  if (!NAME.test(docType)) return fail(400, "Type de document invalide");
  const creds = { ...conn.config, docType, token: decrypt(conn.secret_encrypted) };
  let detected;
  try { detected = await inspectSanity(creds); } catch (e) { return fail(502, e instanceof Error ? e.message : "Lecture de Sanity impossible"); }
  if (!detected.fields.length) return fail(409, `Aucun article de type « ${docType} » à lire dans Sanity.`);

  // Pour chaque contenu : le champ détecté, sinon celui déjà choisi s'il existe vraiment, sinon rien
  const guess = guessFields(detected.fields);
  const names = new Set(detected.fields.map((f) => f.name));
  const fields = { ...conn.config.fields } as SanityFields;
  for (const k of KEYS) {
    const current = fields[k];
    fields[k] = guess[k] ?? (current && names.has(current) ? current : (k === "title" || k === "body") ? current : "");
  }
  const config: SanityConfig = {
    ...conn.config, docType, fields, mapped: true,
    kinds: { ...kindsFor(fields, detected), ...manualKinds(conn.config.manualKinds) }, language: pickLanguage(detected, conn.config.language),
    dateKind: detected.fields.find((f) => f.name === fields.date)?.kind === "datetime" ? "datetime" : "date",
  };
  const { error } = await supabase.from("cms_connections").update({ config }).eq("id", params.id);
  if (error) dbError(error, "connexions.champs");
  return NextResponse.json({ ok: true, docType, fields });
});
