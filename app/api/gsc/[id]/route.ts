import { NextResponse } from "next/server";
import { api, dbError, fail } from "@/lib/api";
import { accessTokenFrom, listSites, stats } from "@/lib/gsc";
import { gscPatch } from "@/lib/schemas";

/** Chiffres déjà lus : Search Console n'a pas de nouvelles données d'une minute à l'autre. */
const CACHE_MS = 5 * 60 * 1000;
const cache = new Map<string, { at: number; data: { sites: string[]; stats: unknown } }>();

/** Sites disponibles et chiffres des 28 derniers jours. */
export const GET = api({ limit: ["gsc", 120, 3600] }, async ({ supabase, params }) => {
  const { data: conn } = await supabase.from("gsc_connections").select("property,refresh_token_encrypted").eq("id", params.id).maybeSingle();
  if (!conn) return fail(404, "Connexion introuvable");
  const hit = cache.get(`${params.id}:${conn.property}`);
  if (hit && Date.now() - hit.at < CACHE_MS) return NextResponse.json(hit.data);
  try {
    const token = await accessTokenFrom(conn.refresh_token_encrypted);
    const [sites, s] = await Promise.all([listSites(token), stats(token, conn.property)]);
    if (cache.size > 200) cache.clear();
    cache.set(`${params.id}:${conn.property}`, { at: Date.now(), data: { sites, stats: s } });
    return NextResponse.json({ sites, stats: s });
  } catch (e) {
    return fail(502, (e as Error).message);
  }
});

/**
 * Change la propriété Search Console utilisée. Réservé au propriétaire de l'espace de travail : `user_id` d'une
 * connexion est toujours le propriétaire (déclencheur `force_workspace_owner`), un membre ne peut pas la modifier.
 */
export const PATCH = api({ body: gscPatch }, async ({ supabase, user, body, params }) => {
  const { data: conn } = await supabase.from("gsc_connections").select("user_id").eq("id", params.id).maybeSingle<{ user_id: string }>();
  if (!conn) return fail(404, "Connexion introuvable");
  if (conn.user_id !== user.id) return fail(403, "Seul le propriétaire du compte peut changer la propriété suivie.");
  const { error } = await supabase.from("gsc_connections").update({ property: body.property }).eq("id", params.id);
  if (error) dbError(error, "gsc.patch");
  return NextResponse.json({ ok: true });
});

export const DELETE = api({}, async ({ supabase, params }) => {
  const { error } = await supabase.from("gsc_connections").delete().eq("id", params.id);
  if (error) dbError(error, "gsc.delete");
  return NextResponse.json({ ok: true });
});
