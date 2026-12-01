import { NextResponse } from "next/server";
import { api, fail } from "@/lib/api";
import { fetchPage } from "@/lib/fetch-page";
import { urlBody } from "@/lib/schemas";

export const POST = api({ body: urlBody, limit: ["sources", 40, 3600] }, async ({ body }) => {
  try {
    const page = await fetchPage(body.url, 12000);
    if (page.text.length < 200) return fail(400, "Cette page contient trop peu de texte lisible.");
    return NextResponse.json({ url: page.url, title: page.title, text: page.text, fetched_at: new Date().toISOString() });
  } catch (e) {
    return fail(502, e instanceof Error ? e.message : "Lecture impossible");
  }
});
