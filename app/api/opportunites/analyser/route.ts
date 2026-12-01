import { api, dbError, fail } from "@/lib/api";
import { readCompetitor } from "@/lib/competitor";
import { consumeQuota, hasQuota, quotaLeft, quotaMessage } from "@/lib/credits";
import { accessTokenFrom, queries } from "@/lib/gsc";
import { keepAliveJson } from "@/lib/keepalive";
import { aiFor } from "@/lib/ai";
import { collectSuggestions, proposeOpportunities, suggestionSeeds, type CompetitorRead } from "@/lib/opportunities";
import { analyseBody } from "@/lib/schemas";
import type { BrandProfile } from "@/lib/types";

export const maxDuration = 120;

/** Une analyse : lit jusqu'à 3 concurrents et les suggestions de Google, puis propose des mots-clés. Elle utilise 1 analyse du quota. */
export const POST = api({ body: analyseBody, limit: ["opportunites", 20, 3600] }, async ({ supabase, body }) => {
  const { data: profile } = await supabase.from("brand_profiles").select("*").eq("id", body.profile_id).maybeSingle<BrandProfile>();
  if (!profile) return fail(404, "Site introuvable");
  const competitors = [...new Set(body.competitors.map((c) => c.trim()).filter(Boolean))];
  const seeds = suggestionSeeds(profile);
  if (!competitors.length && !seeds.length) return fail(400, "Ajoutez un concurrent, ou des mots-clés et des offres dans le site.");

  // Quota vérifié avant, consommé après les pistes enregistrées : une analyse qui échoue ne coûte rien
  const { state, error: creditError } = await quotaLeft(supabase, "analysis");
  if (creditError || !state) return dbError(creditError ?? { message: "quota illisible" }, "opportunites.quota");
  if (!hasQuota(state)) return fail(402, quotaMessage("analysis", state.reason));

  return keepAliveJson(async () => {
    const [gscConn, { data: topics }, { data: articles }, { data: known }] = await Promise.all([
      supabase.from("gsc_connections").select("property,refresh_token_encrypted").eq("profile_id", profile.id).maybeSingle().then((r) => r.data),
      supabase.from("strategy_topics").select("keyword").eq("profile_id", profile.id),
      supabase.from("articles").select("keyword").eq("profile_id", profile.id).limit(200),
      supabase.from("keyword_opportunities").select("keyword").eq("profile_id", profile.id),
    ]);

    // Concurrents lus en parallèle ; celui qui échoue est ignoré, avec la raison gardée pour l'utilisateur
    const problems: string[] = [];
    const reads = await Promise.all(competitors.map(async (c) => {
      try { return await readCompetitor(c); } catch (e) { problems.push(`${c} : ${e instanceof Error ? e.message : "lecture impossible"}`); return null; }
    }));
    const read = reads.filter((r): r is CompetitorRead => !!r);
    for (const r of read) if (!r.titles.length && !r.headings.length) problems.push(`${r.domain} : aucune page d'article lisible`);

    const [suggestions, positioned] = await Promise.all([
      collectSuggestions(seeds),
      gscConn ? accessTokenFrom(gscConn.refresh_token_encrypted).then((t) => queries(t, gscConn.property)).then((q) => q.slice(0, 60).map((x) => x.query)).catch(() => [] as string[]) : Promise.resolve([] as string[]),
    ]);
    if (!read.some((r) => r.titles.length || r.headings.length) && !suggestions.length) fail(502, `Rien à analyser. ${problems.join(" ")}`.trim());

    const covered = [...(topics ?? []).map((t) => t.keyword), ...(articles ?? []).map((a) => a.keyword), ...profile.keywords, ...(known ?? []).map((k) => k.keyword)];
    const ai = await aiFor(supabase);
    const found = await proposeOpportunities({ ai, profile, competitors: read, suggestions, covered, positioned });
    if (!found.length) fail(502, "Aucune nouvelle opportunité trouvée cette fois.");

    const { data: saved, error } = await supabase.from("keyword_opportunities")
      .insert(found.map((o) => ({ profile_id: profile.id, ...o }))).select("*");
    if (error) dbError(error, "opportunites.insert");
    const { state: after } = await consumeQuota(supabase, "analysis");
    const analysesLeft = after ? (after.left === null ? null : Math.max(0, after.left)) : (state.left === null ? null : Math.max(0, state.left - 1));
    return { opportunities: saved, analysesLeft, problems, competitorsRead: read.map((r) => ({ domain: r.domain, pages: r.pagesRead, urls: r.urlsFound })) };
  });
});

