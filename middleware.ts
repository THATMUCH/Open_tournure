import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { siteOrigin } from "./lib/site-origin";
import { timed } from "@/lib/timing";

const PUBLIC_PATHS = ["/connexion", "/auth", "/apercu"];

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
        },
      },
    },
  );

  // getClaims vérifie la signature du jeton localement (clés publiques en cache) et rafraîchit la session :
  // pas d'aller-retour vers le serveur d'authentification à chaque page.
  const { data: claims } = await timed("middleware.getClaims", () => supabase.auth.getClaims());
  const user = claims?.claims ?? null;

  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path.startsWith(p));

  const origin = siteOrigin(request);
  if (!user && !isPublic && !path.startsWith("/api")) {
    const dest = path === "/" ? "/connexion" : `/connexion?next=${encodeURIComponent(path + request.nextUrl.search)}`;
    return NextResponse.redirect(new URL(dest, origin));
  }
  if (user && path === "/connexion") return NextResponse.redirect(new URL("/tableau-de-bord", origin));
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|fonts/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2?)$).*)"],
};
