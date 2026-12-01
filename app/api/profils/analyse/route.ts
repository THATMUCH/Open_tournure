import { NextResponse } from "next/server";
import { aiFor, parseJson } from "@/lib/ai";
import { SITE_CONFLICT_MESSAGE, aiError, api, fail } from "@/lib/api";
import { consumeQuota, hasQuota, quotaLeft, quotaMessage } from "@/lib/credits";
import { crawlSite } from "@/lib/fetch-page";
import { suggestImageStyle } from "@/lib/image-style";
import { getLocale } from "next-intl/server";
import { contentLanguage } from "@/lib/content-language";
import { profileFromSitePrompt } from "@/lib/prompts";
import { PROFILE_LIMIT_MESSAGE, maxProfiles } from "@/lib/limits";
import { urlBody } from "@/lib/schemas";

export const maxDuration = 60;

type Suggestion = {
  name: string; sector: string; audience: string; offers: string[]; usp: string;
  tones: string[]; address: "tu" | "vous"; words_preferred: string[]; sample: string;
};

export const POST = api({ body: urlBody, limit: ["analyse", 12, 3600] }, async ({ supabase, body }) => {
  // Inutile de lire le site et d'appeler l'IA si le profil ne pourra pas être créé
  const maxSites = maxProfiles();
  if (maxSites !== null) {
    const { count } = await supabase.from("brand_profiles").select("id", { count: "exact", head: true });
    if ((count ?? 0) >= maxSites) return fail(403, PROFILE_LIMIT_MESSAGE);
  }
  // Un site appartient à un seul compte : on prévient avant de le lire
  const { data: taken } = await supabase.rpc("site_taken", { p_url: body.url });
  if (taken === true) return fail(409, SITE_CONFLICT_MESSAGE);
  // L'analyse d'un site utilise 1 analyse du quota : vérifiée avant, consommée après le succès
  const { state } = await quotaLeft(supabase, "analysis");
  if (!state) return fail(500, "Quota indisponible, réessayez dans un instant.");
  if (!hasQuota(state)) return fail(402, quotaMessage("analysis", state.reason));
  let pages;
  try { pages = await crawlSite(body.url, 5); } catch (e) {
    // Messages de lecture rédigés pour l'utilisateur (adresse refusée, page illisible…)
    return NextResponse.json({ error: e instanceof Error ? e.message : "Lecture du site impossible" }, { status: 502 });
  }
  try {
    const text = pages.map((p) => `## ${p.title} (${p.url})\n${p.text}`).join("\n\n");
    const language = contentLanguage(await getLocale());
    const { system, user: prompt } = profileFromSitePrompt(text, pages[0].url, language);
    const ai = await aiFor(supabase);
    // Image style is optional: the profile is still created if it fails.
    const [raw, image_style] = await Promise.all([
      ai.complete(system, prompt, 1200),
      suggestImageStyle(ai, pages[0].url, text, language).catch(() => undefined),
    ]);
    const suggestion = parseJson<Suggestion>(raw);
    const { state: after } = await consumeQuota(supabase, "analysis");
    const analysesLeft = after ? (after.left === null ? null : Math.max(0, after.left)) : (state.left === null ? null : Math.max(0, state.left - 1));
    return NextResponse.json({
      analysesLeft,
      suggestion: { ...suggestion, address: suggestion.address === "tu" ? "tu" : "vous" },
      image_style,
      pages: pages.map((p) => ({ url: p.url, title: p.title, text: p.text, fetched_at: new Date().toISOString() })),
    });
  } catch (e) {
    return aiError(e, "profils.analyse", "L'analyse du site a échoué, réessayez.");
  }
});
