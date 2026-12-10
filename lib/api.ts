import { NextResponse } from "next/server";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { z } from "zod";
import { translate } from "./i18n/catalog";
import { SpendCapError } from "./spend";
import { createClient } from "./supabase/server";

export async function getUserOr401() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user };
}

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

/** Erreur dont le message peut être montré tel quel à l'utilisateur. */
export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** Interrompt la requête avec un message destiné à l'utilisateur. */
export const fail = (status: number, message: string): never => { throw new ApiError(status, message); };

/** Erreur de base de données : le détail reste dans les journaux, l'utilisateur ne voit rien de technique. */
export function dbError(error: { message: string }, where: string, locale?: string | null): never {
  console.error(`[${where}]`, error.message);
  return fail(500, translate(locale, "api.generic"));
}

/** Erreur d'un service d'IA : message générique côté client, détail dans les journaux. */
export function aiError(e: unknown, where: string, fallback: string): never {
  if (e instanceof SpendCapError) return fail(402, e.message);
  console.error(`[${where}]`, e);
  return fail(502, fallback);
}

/** Shown when a site already belongs to another account (raised by the database guard). */
export function siteConflictMessage(locale?: string | null) {
  return translate(locale, "errors.SITE_DEJA_UTILISE");
}

export const SITE_CONFLICT_MESSAGE = siteConflictMessage("fr");

/** Détecte l'erreur « site déjà utilisé » de la base. */
export function siteConflict(error: { message: string }): boolean {
  return error.message.includes("SITE_DEJA_UTILISE");
}

/** Détecte l'erreur « limite de profils atteinte » de la base. */
export function profileLimitReached(error: { message: string }): boolean {
  return error.message.includes("PROFILS_LIMITE");
}

export const uuid = z.string().uuid("identifiant invalide");

let rateLimitWarned = false;
/** Une seule alerte par processus : l'absence de la fonction SQL serait sinon répétée à chaque requête. */
function warnRateLimitOnce(message: string) {
  if (rateLimitWarned) return;
  rateLimitWarned = true;
  console.error(`[rate-limit] limitation de débit inactive : ${message}`);
}

type Limit = readonly [key: string, max: number, windowSeconds: number];

type Ctx<S extends z.ZodType | undefined> = {
  req: Request;
  supabase: SupabaseClient;
  user: User;
  body: S extends z.ZodType ? z.infer<S> : undefined;
  params: Record<string, string>;
};

/**
 * Enveloppe d'une route : authentification, limite de débit, lecture et validation du corps (zod),
 * et réponse d'erreur homogène. Le code de la route ne contient plus que son travail.
 */
async function requestLocale() {
  try {
    const { getLocale } = await import("next-intl/server");
    return await getLocale();
  } catch {
    return "fr";
  }
}

export function api<S extends z.ZodType | undefined = undefined>(
  opts: { body?: S; limit?: Limit; maxBytes?: number },
  handler: (c: Ctx<S>) => Promise<Response>,
) {
  return async (req: Request, ctx: { params: Promise<Record<string, string>> }): Promise<Response> => {
    const locale = await requestLocale();
    const t = (path: string, vars?: Record<string, string | number>) => translate(locale, path, vars);
    try {
      const { supabase, user } = await getUserOr401();
      if (!user) return jsonError(t("api.unauthorized"), 401);

      if (opts.limit) {
        const [key, max, windowSeconds] = opts.limit;
        const { data, error } = await supabase.rpc("hit_rate_limit", { p_key: key, p_max: max, p_window_seconds: windowSeconds });
        // Si la fonction n'existe pas encore en base, on laisse passer plutôt que de bloquer tout le monde
        if (error) warnRateLimitOnce(error.message);
        else if (data === false) return jsonError(t("api.rate"), 429);
      }

      let body: unknown;
      if (opts.body) {
        const raw = await req.text();
        if (raw.length > (opts.maxBytes ?? 1_000_000)) return jsonError(t("api.tooLarge"), 413);
        let json: unknown;
        try { json = JSON.parse(raw); } catch { return jsonError(t("api.unreadable")); }
        const parsed = opts.body.safeParse(json);
        if (!parsed.success) {
          const issue = parsed.error.issues[0];
          const field = issue.path.join(".");
          return jsonError(field ? t("api.invalidField", { field, message: issue.message }) : t("api.invalid"));
        }
        body = parsed.data;
      }

      return await handler({ req, supabase, user, body: body as Ctx<S>["body"], params: (await ctx.params) ?? {} });
    } catch (e) {
      if (e instanceof SpendCapError) return jsonError(e.message, 402);
      if (e instanceof ApiError) return jsonError(e.message, e.status);
      console.error("[api]", e);
      return jsonError(t("api.generic"), 500);
    }
  };
}

/** Champs du profil modifiables par l'utilisateur. */
export const PROFILE_FIELDS = [
  "name", "site_url", "tones", "address", "content_language", "words_preferred", "words_avoided", "instructions",
  "sector", "audience", "offers", "usp", "competitors", "keywords", "default_length", "seo_rules",
  "priority_pages", "sources", "examples", "author", "image_style", "publish_per_week", "publish_weeks", "auto_publish", "force_review",
] as const;

/** Postgres refuse \u0000 et les surrogates isolés dans text/jsonb. */
function cleanStrings(v: unknown): unknown {
  if (typeof v === "string") return v.replace(/\u0000/g, "").replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "");
  if (Array.isArray(v)) return v.map(cleanStrings);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, cleanStrings(x)]));
  return v;
}

export function pickProfile(body: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const k of PROFILE_FIELDS) if (k in body) out[k] = cleanStrings(body[k]);
  if ("address" in out && out.address !== "tu" && out.address !== "vous") delete out.address;
  if ("content_language" in out && out.content_language !== "fr" && out.content_language !== "en") delete out.content_language;
  for (const [k, max] of [["publish_per_week", 5], ["publish_weeks", 8]] as const) {
    if (k in out) out[k] = Math.min(max, Math.max(1, Math.round(Number(out[k])) || 1));
  }
  if ("auto_publish" in out) out.auto_publish = out.auto_publish === true;
  if ("force_review" in out) out.force_review = out.force_review !== false;
  return out;
}
