import { NextResponse } from "next/server";
import { api, dbError, fail } from "@/lib/api";
import { topicPatch } from "@/lib/schemas";

export const PATCH = api({ body: topicPatch }, async ({ supabase, body, params }) => {
  if (!Object.keys(body).length) return fail(400, "Rien à modifier");
  const { error } = await supabase.from("strategy_topics").update(body).eq("id", params.id);
  if (error) dbError(error, "strategie.patch");
  return NextResponse.json({ ok: true });
});

export const DELETE = api({}, async ({ supabase, params }) => {
  const { error } = await supabase.from("strategy_topics").delete().eq("id", params.id);
  if (error) dbError(error, "strategie.delete");
  return NextResponse.json({ ok: true });
});
