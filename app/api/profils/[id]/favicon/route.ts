import { NextResponse } from "next/server";
import { api } from "@/lib/api";
import { crawlerUserAgent } from "@/lib/crawler";
import { pickFavicon } from "@/lib/favicon";
import { normalizeUrl } from "@/lib/fetch-page";
import { safeFetch } from "@/lib/safe-fetch";

/** Adresse du favicon du site d'un profil, lue dans les balises de sa page d'accueil. `url` vaut null si le site n'en a pas. */
export const GET = api({ limit: ["favicon", 300, 3600] }, async ({ supabase, params }) => {
  const { data } = await supabase.from("brand_profiles").select("site_url").eq("id", params.id).maybeSingle<{ site_url: string | null }>();
  const cached = { headers: { "Cache-Control": "private, max-age=86400" } };
  if (!data?.site_url) return NextResponse.json({ url: null }, cached);
  try {
    const home = normalizeUrl(data.site_url);
    const res = await safeFetch(home, {
      headers: { "User-Agent": crawlerUserAgent(), Accept: "text/html" },
      timeoutMs: 8000, maxBytes: 1_500_000, truncate: true,
    });
    if (!res.ok) return NextResponse.json({ url: `${home.origin}/favicon.ico` }, cached);
    return NextResponse.json({ url: pickFavicon(await res.text(), res.url || home.toString()) }, cached);
  } catch {
    return NextResponse.json({ url: null }, { headers: { "Cache-Control": "private, max-age=300" } });
  }
});
