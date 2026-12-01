import { NextResponse } from "next/server";
import { api, fail } from "@/lib/api";
import { decrypt } from "@/lib/crypto";
import { listTerms } from "@/lib/wordpress";

/** Catégories et étiquettes du site WordPress lié au profil de l'article. */
export const GET = api({ limit: ["termes", 120, 3600] }, async ({ supabase, params }) => {
  const { data: a } = await supabase.from("articles").select("profile_id").eq("id", params.id).maybeSingle<{ profile_id: string }>();
  if (!a) return fail(404, "Article introuvable");
  const { data: conn } = await supabase.from("cms_connections").select("site_url,username,secret_encrypted")
    .eq("profile_id", a.profile_id).eq("kind", "wordpress").maybeSingle<{ site_url: string; username: string; secret_encrypted: string }>();
  if (!conn) return fail(409, "Aucune connexion WordPress pour ce site.");
  try {
    return NextResponse.json(await listTerms({ siteUrl: conn.site_url, username: conn.username, appPassword: decrypt(conn.secret_encrypted) }));
  } catch (e) {
    return fail(502, e instanceof Error ? e.message : "Lecture des catégories impossible");
  }
});
