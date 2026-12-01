import { NextResponse } from "next/server";
import { aiFor } from "@/lib/ai";
import { keepAliveJson } from "@/lib/keepalive";
import { aiError, ApiError, api, dbError, fail } from "@/lib/api";
import { accessTokenFrom, opportunities, queries } from "@/lib/gsc";
import { brandContext } from "@/lib/prompts";
import { suggestionsBody } from "@/lib/schemas";
import type { BrandProfile, Intent } from "@/lib/types";

export const maxDuration = 120;

type Suggestion = { keyword: string; intent: Intent; title: string; reason: string };

const SCHEMA = {
  type: "object" as const,
  properties: {
    topics: {
      type: "array",
      items: {
        type: "object",
        properties: {
          keyword: { type: "string" },
          intent: { type: "string", enum: ["informer", "comparer", "acheter"] },
          title: { type: "string" },
          reason: { type: "string" },
        },
        required: ["keyword", "intent", "title", "reason"],
      },
    },
  },
  required: ["topics"],
};

const WEEK_DAYS: Record<number, number[]> = { 1: [2], 2: [2, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5] };

/** Dates de publication : à partir du lundi prochain, selon la cadence choisie. */
function slots(count: number, perWeek: number) {
  const monday = new Date();
  monday.setHours(12, 0, 0, 0);
  monday.setDate(monday.getDate() + ((8 - monday.getDay()) % 7 || 7));
  const out: string[] = [];
  for (let w = 0; out.length < count; w++) {
    for (const d of WEEK_DAYS[perWeek]) {
      if (out.length >= count) break;
      const date = new Date(monday);
      date.setDate(monday.getDate() + w * 7 + d - 1);
      out.push(date.toISOString().slice(0, 10));
    }
  }
  return out;
}

export const POST = api({ body: suggestionsBody, limit: ["suggestions", 12, 3600] }, async ({ supabase, user, body: b }) => {
  const perWeek = Math.min(5, Math.max(1, Math.round(b.per_week ?? 2)));
  const weeks = Math.min(8, Math.max(1, Math.round(b.weeks ?? 4)));
  const count = perWeek * weeks;
  const seeds = (b.keywords ?? []).map((k) => k.trim()).filter(Boolean).slice(0, 20);

  const { data: profile } = await supabase.from("brand_profiles").select("*").eq("id", b.profile_id).maybeSingle<BrandProfile>();
  if (!profile) return fail(404, "Site introuvable");

  const [{ data: topics }, { data: articles }, { data: gscConn }] = await Promise.all([
    supabase.from("strategy_topics").select("keyword").eq("profile_id", profile.id).neq("status", "ecarte"),
    supabase.from("articles").select("keyword,title").eq("profile_id", profile.id).limit(100),
    supabase.from("gsc_connections").select("property,refresh_token_encrypted").eq("profile_id", profile.id).maybeSingle(),
  ]);

  let opps: ReturnType<typeof opportunities> = [];
  if (gscConn) {
    try { opps = opportunities(await queries(await accessTokenFrom(gscConn.refresh_token_encrypted), gscConn.property)); } catch { /* Search Console indisponible : on continue sans */ }
  }
  const existing = [...new Set([...(topics ?? []).map((t) => t.keyword), ...(articles ?? []).map((a) => a.keyword)])].slice(0, 80);
  if (!seeds.length && !opps.length && !profile.keywords.length) return fail(400, "Ajoutez au moins un mot-clé de départ.");

  const system = `Tu es le stratège éditorial SEO de la marque décrite ci-dessous. Tu construis un calendrier de sujets d'articles de blog qui attirent des lecteurs réels et servent l'activité de la marque.\n\n${brandContext(profile)}`;
  const prompt = `Propose exactement ${count} sujets d'articles, tous différents, classés du plus prioritaire au moins prioritaire.

Mots-clés de départ donnés par le client : ${seeds.length ? seeds.map((k) => `« ${k} »`).join(", ") : "aucun"}.
Mots-clés déjà dans le profil de la marque : ${profile.keywords.length ? profile.keywords.join(", ") : "aucun"}.
${opps.length ? `Requêtes sur lesquelles le site apparaît déjà mal classé dans Google (impressions sur 90 jours, position moyenne). Ce sont les occasions les plus faciles à gagner :\n${opps.map((o) => `- « ${o.query} » : ${o.impressions} impressions, position ${o.position}`).join("\n")}` : "Pas de données Search Console."}
${existing.length ? `Sujets déjà traités ou prévus, à ne pas répéter : ${existing.join(" ; ")}.` : ""}

Règles :
- chaque sujet a un mot-clé principal tel que les internautes le tapent dans Google, en français, 2 à 6 mots ;
- mélange les intentions : des articles pour s'informer, pour comparer, pour acheter, selon ce qui sert l'activité ;
- groupe les sujets en cocon : des articles qui se complètent autour des mêmes thèmes ;
- donne un titre de travail accrocheur, dans le ton de la marque ;
- « reason » : une phrase qui dit pourquoi ce sujet maintenant (occasion Search Console, lien avec une offre, complète un autre sujet).`;

  // La proposition peut prendre une minute : réponse en flux pour ne pas être coupée par le proxy
  return keepAliveJson(async () => {
    try {
      const ai = await aiFor(supabase);
      const out = await ai.completeJson<{ topics: Suggestion[] }>(system, prompt, SCHEMA, 8000);
      const clean = (out.topics ?? []).filter((t) => t && typeof t.keyword === "string" && t.keyword.trim()).slice(0, count);
      if (!clean.length) return fail(502, "Aucun sujet proposé, réessayez.");
      const dates = slots(clean.length, perWeek);
      const rows = clean.map((t, i) => ({
        user_id: user.id, profile_id: profile.id, keyword: t.keyword.trim().slice(0, 120),
        title: String(t.title ?? "").trim().slice(0, 200), reason: String(t.reason ?? "").trim().slice(0, 400),
        intent: (["informer", "comparer", "acheter"] as const).includes(t.intent) ? t.intent : "informer",
        source: "ia" as const, planned_for: dates[i], status: "propose" as const,
      }));
      const { data, error } = await supabase.from("strategy_topics").insert(rows).select("*");
      if (error) dbError(error, "strategie.suggestions");
      return { topics: data, searchConsole: opps.length > 0 };
    } catch (e) {
      if (e instanceof ApiError) throw e;
      return aiError(e, "strategie.suggestions", "La proposition a échoué, réessayez.");
    }
  });
});
