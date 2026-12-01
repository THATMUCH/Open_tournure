import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { getUserOr401 } from "@/lib/api";
import { authUrl, siteOrigin } from "@/lib/gsc";

export async function GET(req: Request) {
  const { user } = await getUserOr401();
  const url = new URL(req.url);
  const origin = siteOrigin(req);
  if (!user) return NextResponse.redirect(new URL("/connexion", origin));
  const profile = url.searchParams.get("profile");
  if (!profile) return NextResponse.redirect(new URL("/connexions", origin));
  const state = `${randomBytes(16).toString("hex")}.${profile}`;
  let target: string;
  try { target = authUrl(origin, state); } catch (e) {
    return NextResponse.redirect(new URL(`/connexions?gsc=${encodeURIComponent((e as Error).message)}`, origin));
  }
  const res = NextResponse.redirect(target);
  res.cookies.set("gsc_state", state, { httpOnly: true, sameSite: "lax", secure: origin.startsWith("https:"), maxAge: 600, path: "/api/gsc" });
  return res;
}
