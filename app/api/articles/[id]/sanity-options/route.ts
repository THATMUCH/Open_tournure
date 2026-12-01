import { NextResponse } from "next/server";
import { api, fail } from "@/lib/api";
import { decrypt } from "@/lib/crypto";
import { listChoices, type SanityConfig } from "@/lib/sanity";

/** Valeurs possibles des champs à choisir par article (catégorie, auteur…), lues dans le Sanity du profil. */
export const GET = api({ limit: ["sanity-options", 120, 3600] }, async ({ supabase, params }) => {
  const { data: a } = await supabase.from("articles").select("profile_id").eq("id", params.id).maybeSingle<{ profile_id: string }>();
  if (!a) return fail(404, "Article introuvable");
  const { data: conn } = await supabase.from("cms_connections").select("secret_encrypted,config")
    .eq("profile_id", a.profile_id).eq("kind", "sanity").maybeSingle<{ secret_encrypted: string; config: SanityConfig }>();
  if (!conn) return fail(409, "Aucune connexion Sanity pour ce site.");
  const extras = conn.config.extras ?? [];
  if (!extras.length) return NextResponse.json({ choices: [] });
  try {
    return NextResponse.json({ choices: await listChoices({ ...conn.config, token: decrypt(conn.secret_encrypted) }, extras) });
  } catch (e) {
    return fail(502, e instanceof Error ? e.message : "Lecture de Sanity impossible");
  }
});
