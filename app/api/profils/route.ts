import { NextResponse } from "next/server";
import { SITE_CONFLICT_MESSAGE, api, dbError, fail, pickProfile, profileLimitReached, siteConflict } from "@/lib/api";
import { PROFILE_LIMIT_MESSAGE, maxProfiles } from "@/lib/limits";
import { profileBody } from "@/lib/schemas";

export const POST = api({ body: profileBody, maxBytes: 3_000_000 }, async ({ supabase, user, body }) => {
  const fields = pickProfile(body);
  if (!fields.name || typeof fields.name !== "string") return fail(400, "Le nom du profil est requis");
  const maxSites = maxProfiles();
  if (maxSites !== null) {
    const { count } = await supabase.from("brand_profiles").select("id", { count: "exact", head: true });
    if ((count ?? 0) >= maxSites) return fail(403, PROFILE_LIMIT_MESSAGE);
  }
  const { data, error } = await supabase.from("brand_profiles").insert({ ...fields, user_id: user.id }).select("id").single();
  if (error) {
    if (siteConflict(error)) return fail(409, SITE_CONFLICT_MESSAGE);
    if (profileLimitReached(error)) return fail(403, PROFILE_LIMIT_MESSAGE);
    dbError(error, "profils.create");
  }
  return NextResponse.json({ id: data!.id });
});
