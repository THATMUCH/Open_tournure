import { NextResponse } from "next/server";
import { api, dbError, fail } from "@/lib/api";
import { imagePatch } from "@/lib/schemas";

/** Sélectionne une image comme image à la une, ou modifie son texte alternatif. */
export const PATCH = api({ body: imagePatch }, async ({ supabase, body, params }) => {
  const { id, imageId } = params;
  if (typeof body.alt === "string") {
    const { error } = await supabase.from("article_images").update({ alt: body.alt }).eq("id", imageId).eq("article_id", id);
    if (error) dbError(error, "images.alt");
  }
  if (body.selected === true) {
    await supabase.from("article_images").update({ selected: false }).eq("article_id", id).eq("kind", "cover");
    const { error } = await supabase.from("article_images").update({ selected: true }).eq("id", imageId).eq("article_id", id);
    if (error) dbError(error, "images.select");
  }
  return NextResponse.json({ ok: true });
});

export const DELETE = api({}, async ({ supabase, params }) => {
  const { id, imageId } = params;
  const { data: img } = await supabase.from("article_images").select("path").eq("id", imageId).eq("article_id", id).maybeSingle<{ path: string }>();
  if (!img) return fail(404, "Image introuvable");
  await supabase.storage.from("article-images").remove([img.path]);
  const { error } = await supabase.from("article_images").delete().eq("id", imageId);
  if (error) dbError(error, "images.delete");
  return NextResponse.json({ ok: true });
});
