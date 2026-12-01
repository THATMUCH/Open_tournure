import { decrypt } from "./crypto";

export const GSC_SCOPES = ["https://www.googleapis.com/auth/webmasters.readonly", "openid", "email"].join(" ");

export { siteOrigin } from "./site-origin";

export function redirectUri(origin: string) {
  return `${origin}/api/gsc/callback`;
}

function creds() {
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!id || !secret) throw new Error("GOOGLE_CLIENT_ID et GOOGLE_CLIENT_SECRET manquants dans .env.local");
  return { id, secret };
}

export function authUrl(origin: string, state: string) {
  const p = new URLSearchParams({
    client_id: creds().id,
    redirect_uri: redirectUri(origin),
    response_type: "code",
    scope: GSC_SCOPES,
    access_type: "offline",
    prompt: "consent",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

type Tokens = { access_token: string; refresh_token?: string; id_token?: string; expires_in?: number };

async function tokenRequest(body: Record<string, string>): Promise<Tokens> {
  const { id, secret } = creds();
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: id, client_secret: secret, ...body }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error_description ?? "Échec de l'échange avec Google");
  return data;
}

export const exchangeCode = (code: string, origin: string) =>
  tokenRequest({ code, grant_type: "authorization_code", redirect_uri: redirectUri(origin) });

/** Jetons d'accès déjà obtenus : Google les garde valables environ une heure, inutile d'en redemander un à chaque appel. */
const accessTokens = new Map<string, { token: string; expiresAt: number }>();

export async function accessTokenFrom(refreshEncrypted: string) {
  const cached = accessTokens.get(refreshEncrypted);
  if (cached && cached.expiresAt > Date.now()) return cached.token;
  const res = await tokenRequest({ refresh_token: decrypt(refreshEncrypted), grant_type: "refresh_token" });
  if (accessTokens.size > 200) accessTokens.clear();
  // Marge de 2 minutes avant l'expiration réelle
  accessTokens.set(refreshEncrypted, { token: res.access_token, expiresAt: Date.now() + Math.max(0, (res.expires_in ?? 3600) - 120) * 1000 });
  return res.access_token;
}

export function emailFromIdToken(idToken?: string) {
  if (!idToken) return null;
  try { return JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString()).email ?? null; } catch { return null; }
}

async function gsc<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`https://www.googleapis.com/webmasters/v3/${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message ?? "Erreur Search Console");
  return data as T;
}

export async function listSites(token: string) {
  const d = await gsc<{ siteEntry?: { siteUrl: string; permissionLevel: string }[] }>(token, "sites");
  return (d.siteEntry ?? []).filter((s) => s.permissionLevel !== "siteUnverifiedUser").map((s) => s.siteUrl);
}

/** Choisit la propriété qui correspond à l'adresse du site du profil. */
export function matchSite(sites: string[], siteUrl?: string | null) {
  if (!sites.length) return null;
  if (siteUrl) {
    try {
      const host = new URL(/^https?:\/\//.test(siteUrl) ? siteUrl : `https://${siteUrl}`).hostname.replace(/^www\./, "");
      const hit = sites.find((s) => s === `sc-domain:${host}`) ?? sites.find((s) => s.includes(host));
      if (hit) return hit;
    } catch { /* adresse invalide */ }
  }
  return sites[0];
}

const day = (d: Date) => d.toISOString().slice(0, 10);

/** Clics, impressions et position moyenne sur 28 jours, et les 5 meilleures pages. */
export async function stats(token: string, property: string) {
  const end = new Date(Date.now() - 2 * 864e5); // les données ont ~2 jours de retard
  const start = new Date(end.getTime() - 27 * 864e5);
  const query = (dimensions: string[], rowLimit: number) => gsc<{ rows?: { keys?: string[]; clicks: number; impressions: number; position: number }[] }>(
    token, `sites/${encodeURIComponent(property)}/searchAnalytics/query`,
    { method: "POST", body: JSON.stringify({ startDate: day(start), endDate: day(end), dimensions, rowLimit }) },
  );
  const [total, pages] = await Promise.all([query([], 1), query(["page"], 5)]);
  const t = total.rows?.[0];
  return {
    clicks: Math.round(t?.clicks ?? 0),
    impressions: Math.round(t?.impressions ?? 0),
    position: t ? Math.round(t.position * 10) / 10 : null,
    pages: (pages.rows ?? []).map((r) => ({ url: r.keys?.[0] ?? "", clicks: Math.round(r.clicks), impressions: Math.round(r.impressions), position: Math.round(r.position * 10) / 10 })),
  };
}

export type GscQuery = { query: string; clicks: number; impressions: number; position: number };

/** Requêtes de recherche des 90 derniers jours (jusqu'à 250). */
export async function queries(token: string, property: string): Promise<GscQuery[]> {
  const end = new Date(Date.now() - 2 * 864e5);
  const start = new Date(end.getTime() - 89 * 864e5);
  const d = await gsc<{ rows?: { keys?: string[]; clicks: number; impressions: number; position: number }[] }>(
    token, `sites/${encodeURIComponent(property)}/searchAnalytics/query`,
    { method: "POST", body: JSON.stringify({ startDate: day(start), endDate: day(end), dimensions: ["query"], rowLimit: 250 }) },
  );
  return (d.rows ?? []).map((r) => ({ query: r.keys?.[0] ?? "", clicks: Math.round(r.clicks), impressions: Math.round(r.impressions), position: Math.round(r.position * 10) / 10 }));
}

/** Requêtes déjà visibles mais mal classées : les plus faciles à gagner. */
export function opportunities(rows: GscQuery[]) {
  return rows.filter((r) => r.query && r.impressions >= 20 && r.position >= 4 && r.position <= 30)
    .sort((a, b) => b.impressions - a.impressions).slice(0, 30);
}
