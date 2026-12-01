import { NextResponse } from "next/server";
import { api, fail } from "@/lib/api";
import { guessFields, inspectSanity, listChoices, listDocTypes, pickLanguage } from "@/lib/sanity";
import { sanityProbeBody } from "@/lib/schemas";

const ID = /^[a-z0-9-]{4,40}$/;
const NAME = /^[A-Za-z0-9_.-]{1,60}$/;

/** Lit un article existant du jeu de données pour proposer les champs, et repérer ceux qui sont multilingues. */
export const POST = api({ body: sanityProbeBody, limit: ["sanity-schema", 30, 3600] }, async ({ body }) => {
  const projectId = body.project_id.trim().toLowerCase();
  const dataset = body.dataset?.trim() || "production";
  const docType = body.doc_type?.trim() || "post";
  if (!ID.test(projectId)) return fail(400, "Identifiant de projet Sanity invalide");
  if (!NAME.test(dataset) || !NAME.test(docType)) return fail(400, "Jeu de données ou type de document invalide");
  try {
    const detected = await inspectSanity({ projectId, dataset, docType, token: body.token.trim() });
    // Aucun article de ce type : on propose les types qui existent vraiment dans le jeu de données
    if (!detected.fields.length) {
      const types = await listDocTypes({ projectId, dataset, token: body.token.trim() }).catch(() => []);
      return NextResponse.json({ ...detected, guess: {}, language: "fr", candidates: [], types });
    }
    const guess = guessFields(detected.fields);
    // Champs à choisir par article : références et champs texte à valeurs limitées, hors champs déjà gérés
    const mapped = new Set([...Object.values(guess), ...(body.mapped ?? [])]);
    const names = detected.fields.filter((f) => !f.i18n && !mapped.has(f.name) && (f.kind === "reference" || f.kind === "string")).map((f) => f.name).slice(0, 12);
    const choices = await listChoices({ projectId, dataset, docType, token: body.token.trim() }, names).catch(() => []);
    const candidates = choices.filter((c) => c.type === "reference" ? c.options.length > 0 : c.options.length > 0 && c.options.length <= 30)
      .map((c) => ({ name: c.name, type: c.type, count: c.options.length, sample: c.options.slice(0, 3).map((o) => o.label) }));
    return NextResponse.json({ ...detected, guess, language: pickLanguage(detected), candidates });
  } catch (e) {
    return fail(502, e instanceof Error ? e.message : "Lecture de Sanity impossible");
  }
});
