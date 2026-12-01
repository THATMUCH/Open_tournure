import { NextResponse } from "next/server";
import { api, dbError } from "@/lib/api";
import { articlePatch } from "@/lib/schemas";

export const PATCH = api({ body: articlePatch }, async ({ supabase, body, params }) => {
  if (!Object.keys(body).length) return NextResponse.json({ ok: true });
  const { error } = await supabase.from("articles").update(body).eq("id", params.id);
  if (error) dbError(error, "articles.patch");
  return NextResponse.json({ ok: true });
});

export const DELETE = api({}, async ({ supabase, params }) => {
  const { error } = await supabase.from("articles").delete().eq("id", params.id);
  if (error) dbError(error, "articles.delete");
  return NextResponse.json({ ok: true });
});
