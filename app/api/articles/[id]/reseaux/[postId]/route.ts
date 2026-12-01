import { NextResponse } from "next/server";
import { api, dbError } from "@/lib/api";
import { socialPatch } from "@/lib/schemas";

/** Enregistre le texte modifié à la main. */
export const PATCH = api({ body: socialPatch }, async ({ supabase, body, params }) => {
  const { error } = await supabase.from("article_social_posts").update({ content: body.content }).eq("id", params.postId).eq("article_id", params.id);
  if (error) dbError(error, "reseaux.patch");
  return NextResponse.json({ ok: true });
});

export const DELETE = api({}, async ({ supabase, params }) => {
  const { error } = await supabase.from("article_social_posts").delete().eq("id", params.postId).eq("article_id", params.id);
  if (error) dbError(error, "reseaux.delete");
  return NextResponse.json({ ok: true });
});
