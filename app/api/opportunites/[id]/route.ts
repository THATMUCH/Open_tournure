import { NextResponse } from "next/server";
import { api, dbError } from "@/lib/api";
import { opportunityPatch } from "@/lib/schemas";

export const PATCH = api({ body: opportunityPatch }, async ({ supabase, body, params }) => {
  const { error } = await supabase.from("keyword_opportunities").update({ status: body.status }).eq("id", params.id);
  if (error) dbError(error, "opportunites.patch");
  return NextResponse.json({ ok: true });
});

export const DELETE = api({}, async ({ supabase, params }) => {
  const { error } = await supabase.from("keyword_opportunities").delete().eq("id", params.id);
  if (error) dbError(error, "opportunites.delete");
  return NextResponse.json({ ok: true });
});
