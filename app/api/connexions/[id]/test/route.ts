import { NextResponse } from "next/server";
import { api, fail } from "@/lib/api";
import { testSanityConnection, testWordPress, type Step } from "@/lib/connection-test";
import { decrypt } from "@/lib/crypto";
import type { SanityConfig } from "@/lib/sanity";

export const maxDuration = 60;

type Conn = { kind: "wordpress" | "sanity"; profile_id: string; site_url: string; username: string; secret_encrypted: string; config: SanityConfig | Record<string, never> };

/** Teste une connexion de bout en bout : droits et envoi réel d'un brouillon de test, supprimé aussitôt. */
export const POST = api({ limit: ["test-connexion", 30, 3600] }, async ({ supabase, params }) => {
  const { data: conn } = await supabase.from("cms_connections").select("kind,profile_id,site_url,username,secret_encrypted,config").eq("id", params.id).maybeSingle<Conn>();
  if (!conn) return fail(404, "Connexion introuvable");
  let steps: Step[];
  try {
    const secret = decrypt(conn.secret_encrypted);
    steps = conn.kind === "wordpress"
      ? await testWordPress({ siteUrl: conn.site_url, username: conn.username, appPassword: secret })
      : await testSanityConnection({ ...(conn.config as SanityConfig), token: secret, siteUrl: conn.site_url });
  } catch (e) {
    console.error("[connexions.test]", e);
    return fail(500, "Le test n'a pas pu être lancé : ressaisissez le mot de passe ou le jeton de cette connexion.");
  }
  // Quand un site a deux connexions de publication, WordPress reçoit les articles en priorité
  const { data: all } = await supabase.from("cms_connections").select("kind").eq("profile_id", conn.profile_id).returns<{ kind: string }[]>();
  const kinds = (all ?? []).map((c) => c.kind);
  if (kinds.length > 1) {
    const used = kinds.includes("wordpress") ? "wordpress" : kinds[0];
    steps.push({ label: "Publication qui reçoit les articles du site", ok: used === conn.kind, warn: used !== conn.kind, detail: used === conn.kind ? "ce site" : `ce site a aussi une connexion ${used === "wordpress" ? "WordPress" : "Sanity"}, qui reçoit les articles en priorité : déconnectez-le pour envoyer vers celui-ci` });
  }
  return NextResponse.json({ steps, ok: steps.every((s) => s.ok || s.warn) });
});
