import { cache } from "react";
import { cookies } from "next/headers";
import { ACTIVE_SITE_COOKIE, resolveActiveSiteId } from "./active-site";
import { completeness } from "./completeness";
import { createClient } from "./supabase/server";
import { timed } from "./timing";
import type { Account, BrandProfile, CmsKind } from "./types";

export type SessionUser = { id: string; email: string };

/**
 * Utilisateur et compte de la requête en cours. `cache` mutualise l'appel : le layout et les pages
 * partagent une seule lecture de la session (jeton vérifié localement) et de `accounts` par rendu.
 */
export const getSession = cache(() => timed("getSession", async () => {
  const supabase = await createClient();
  const [{ data: claims }, { data: account }] = await Promise.all([
    supabase.auth.getClaims(),
    // « * » : les quotas d'images et d'analyses (migrations 0009 et 0011) doivent arriver avec le compte, sans casser la lecture si une migration manque
    supabase.from("accounts").select("*").maybeSingle<Account>(),
  ]);
  const c = claims?.claims;
  return {
    user: c?.sub ? ({ id: c.sub, email: typeof c.email === "string" ? c.email : "" } satisfies SessionUser) : null,
    account: account ?? null,
  };
}));

export const creditsLeftOf = (account: Account | null) =>
  account ? Math.max(0, account.monthly_credits - account.credits_used) : 0;

/** Profils de l'espace de travail, une seule lecture par rendu (layout et pages la partagent). */
export const getProfiles = cache(() => timed("getProfiles", async () => {
  const supabase = await createClient();
  const { data } = await supabase.from("brand_profiles").select("*").order("created_at").returns<BrandProfile[]>();
  return data ?? [];
}));

/**
 * Site actif de la requête : le cookie s'il désigne un site existant (la lecture passe par la RLS),
 * sinon le site le plus complet (à égalité, le premier créé).
 */
export const getActiveProfile = cache(async () => {
  const [profiles, jar] = await Promise.all([getProfiles(), cookies()]);
  const best = [...profiles].sort((a, b) => completeness(b).pct - completeness(a).pct)[0]?.id ?? null;
  const id = resolveActiveSiteId(jar.get(ACTIVE_SITE_COOKIE)?.value, profiles, best);
  return profiles.find((p) => p.id === id) ?? null;
});

/** Sites de publication connectés, par profil. */
export const getCmsKinds = cache(() => timed("getCmsKinds", async () => {
  const supabase = await createClient();
  const { data } = await supabase.from("cms_connections").select("profile_id,kind").returns<{ profile_id: string; kind: CmsKind }[]>();
  const byProfile: Record<string, CmsKind[]> = {};
  for (const c of data ?? []) (byProfile[c.profile_id] ??= []).push(c.kind);
  return byProfile;
}));

export { ownDisplayName } from "./session-name";
