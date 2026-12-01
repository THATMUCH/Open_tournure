import { NextResponse } from "next/server";
import { getUserOr401 } from "@/lib/api";
import { encrypt } from "@/lib/crypto";
import { accessTokenFrom, emailFromIdToken, exchangeCode, listSites, siteOrigin, matchSite } from "@/lib/gsc";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = siteOrigin(req);
  const back = (msg: string) => {
    const res = NextResponse.redirect(new URL(`/connexions?gsc=${encodeURIComponent(msg)}`, origin));
    res.cookies.delete({ name: "gsc_state", path: "/api/gsc" });
    return res;
  };
  const { supabase, user } = await getUserOr401();
  if (!user) return NextResponse.redirect(new URL("/connexion", origin));

  const state = url.searchParams.get("state");
  const cookie = req.headers.get("cookie")?.match(/(?:^|; )gsc_state=([^;]+)/)?.[1];
  const code = url.searchParams.get("code");
  if (url.searchParams.get("error")) return back("Connexion à Google annulée.");
  if (!code || !state || state !== cookie) return back("Connexion à Google invalide, réessayez.");
  const profileId = state.split(".")[1];

  try {
    const { data: profile } = await supabase.from("brand_profiles").select("id,site_url").eq("id", profileId).maybeSingle();
    if (!profile) return back("Site introuvable.");
    const tokens = await exchangeCode(code, origin);
    if (!tokens.refresh_token) return back("Google n'a pas renvoyé d'autorisation durable, réessayez.");
    const sites = await listSites(await accessTokenFrom(encrypt(tokens.refresh_token)));
    const property = matchSite(sites, profile.site_url);
    if (!property) return back("Aucun site Search Console trouvé sur ce compte Google.");
    const { error } = await supabase.from("gsc_connections").upsert({
      profile_id: profile.id, user_id: user.id, property,
      google_email: emailFromIdToken(tokens.id_token), refresh_token_encrypted: encrypt(tokens.refresh_token),
    }, { onConflict: "profile_id" });
    if (error) return back(error.message);
    return back("Search Console connecté.");
  } catch (e) {
    return back((e as Error).message);
  }
}
