import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-redirect";
import { siteOrigin } from "@/lib/site-origin";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const origin = siteOrigin(request);
  const code = url.searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Invitée par e-mail : on la rattache à l'équipe avant tout, pour qu'elle voie l'espace de travail de l'équipe
      await supabase.rpc("claim_email_invites");
      const next = safeNext(url.searchParams.get("next"), origin);
      if (next) return NextResponse.redirect(new URL(next, origin));
      const { count } = await supabase.from("brand_profiles").select("id", { count: "exact", head: true });
      return NextResponse.redirect(new URL(count ? "/tableau-de-bord" : "/sites/nouveau", origin));
    }
  }
  return NextResponse.redirect(new URL("/connexion?erreur=lien", origin));
}
