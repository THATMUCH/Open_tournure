import { NextResponse } from "next/server";
import { SITE_CONFLICT_MESSAGE, api, dbError, fail, pickProfile, siteConflict } from "@/lib/api";
import { profileBody } from "@/lib/schemas";

export const PATCH = api({ body: profileBody, maxBytes: 3_000_000 }, async ({ supabase, body, params }) => {
  const { error } = await supabase.from("brand_profiles").update(pickProfile(body)).eq("id", params.id);
  if (error) {
    if (siteConflict(error)) return fail(409, SITE_CONFLICT_MESSAGE);
    dbError(error, "profils.patch");
  }
  return NextResponse.json({ ok: true, saved_at: new Date().toISOString() });
});

export const DELETE = api({}, async ({ supabase, params }) => {
  const { error } = await supabase.from("brand_profiles").delete().eq("id", params.id);
  if (error) dbError(error, "profils.delete");
  return NextResponse.json({ ok: true });
});
