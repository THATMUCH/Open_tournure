import { NextResponse } from "next/server";
import { aiFor } from "@/lib/ai";
import { aiError, api, fail } from "@/lib/api";
import { suggestImageStyle } from "@/lib/image-style";
import { urlBody } from "@/lib/schemas";

export const maxDuration = 60;

/** Propose un style d'image à partir du site de la marque. */
export const POST = api({ body: urlBody, limit: ["style-images", 20, 3600] }, async ({ supabase, body }) => {
  try {
    const ai = await aiFor(supabase);
    return NextResponse.json({ image_style: await suggestImageStyle(ai, body.url) });
  } catch (e) {
    if (e instanceof Error && /adresse|page|http|délai/i.test(e.message)) return fail(502, e.message);
    return aiError(e, "profils.style-images", "L'analyse du style a échoué, réessayez.");
  }
});
