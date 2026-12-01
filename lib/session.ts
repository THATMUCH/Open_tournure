import { cache } from "react";
import { cookies } from "next/headers";
import { ACTIVE_SITE_COOKIE, resolveActiveSiteId } from "./active-site";
import { completeness } from "./completeness";
import { quotaLimitOf } from "./credits";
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
    supabase.from("accounts").select("*").maybeSingle<Account>(),
  ]);
  const c = claims?.claims;
  return {
    user: c?.sub ? ({ id: c.sub, email: typeof c.email === "string" ? c.email : "" } satisfies SessionUser) : null,
    account: account ?? null,
  };
}));

export function monthlyUsedOf(account: Account | null, field: "credits_used" | "images_used" | "analyses_used"): number {
  if (!account) return 0;
  const currentPeriod = `${new Date().toISOString().slice(0, 7)}-01`;
  if (account.period_start && account.period_start < currentPeriod) return 0;
  return account[field] ?? 0;
}

export const creditsLeftOf = (account: Account | null): number | null => {
  const limit = quotaLimitOf("credit");
  if (limit === null) return null;
  return account ? Math.max(0, limit - monthlyUsedOf(account, "credits_used")) : 0;
};

export const imagesLeftOf = (account: Account | null): number | null => {
  const limit = quotaLimitOf("image");
  if (limit === null) return null;
  return account ? Math.max(0, limit - monthlyUsedOf(account, "images_used")) : 0;
};

export const analysesLeftOf = (account: Account | null): number | null => {
  const limit = quotaLimitOf("analysis");
  if (limit === null) return null;
  return account ? Math.max(0, limit - monthlyUsedOf(account, "analyses_used")) : 0;
};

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
