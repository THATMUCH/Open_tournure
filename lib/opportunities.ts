import { completeJson } from "./ai";
import { googleSuggest, readCompetitor } from "./competitor";
import { brandContext } from "./prompts";
import type { BrandProfile, Intent } from "./types";

export type Opportunity = { keyword: string; intent: Intent; reason: string; source: "concurrent" | "suggestion"; competitor: string };
export type CompetitorRead = Awaited<ReturnType<typeof readCompetitor>>;

const SCHEMA = {
  type: "object" as const,
  properties: {
    opportunities: {
      type: "array",
      items: {
        type: "object",
        properties: {
          keyword: { type: "string" },
          intent: { type: "string", enum: ["informer", "comparer", "acheter"] },
          reason: { type: "string" },
          source: { type: "string", enum: ["concurrent", "suggestion"] },
          competitor: { type: "string" },
        },
        required: ["keyword", "intent", "reason", "source", "competitor"],
      },
    },
  },
  required: ["opportunities"],
};

/** Mots de départ pour les suggestions : les mots-clés du profil, sinon ses offres. */
export function suggestionSeeds(profile: Pick<BrandProfile, "keywords" | "offers" | "sector">) {
  const seeds = [...profile.keywords, ...profile.offers, profile.sector ?? ""].map((s) => s.trim()).filter((s) => s.length >= 3 && s.length <= 60);
  return [...new Set(seeds)].slice(0, 4);
}

/** Suggestions de Google autour des mots de départ, sans doublon et sans les mots de départ eux-mêmes. */
export async function collectSuggestions(seeds: string[]) {
  const queries = seeds.flatMap((s) => [s, `${s} comment`]);
  const lists = await Promise.all(queries.map(googleSuggest));
  const lower = new Set(seeds.map((s) => s.toLowerCase()));
  return [...new Set(lists.flat().map((s) => s.trim()))].filter((s) => !lower.has(s.toLowerCase())).slice(0, 60);
}

const clip = (items: string[], max: number) => { let n = 0; return items.filter((i) => (n += i.length + 3) <= max); };

/** Compare ce que lisent les concurrents et Google avec ce que la marque couvre déjà, et propose des mots-clés. */
export async function proposeOpportunities(input: {
  profile: BrandProfile; competitors: CompetitorRead[]; suggestions: string[]; covered: string[]; positioned: string[]; count?: number;
}): Promise<Opportunity[]> {
  const { profile, competitors, suggestions, covered, positioned } = input;
  const count = input.count ?? 20;
  const system = `Tu es le stratège SEO de la marque décrite ci-dessous. Tu repères des mots-clés que ses concurrents travaillent et qu'elle ne couvre pas encore.\\n\\n${brandContext(profile)}`;
  const evidence = competitors.map((c) =>
    `### ${c.domain}\\nTitres d'articles (tirés des adresses) : ${clip(c.titles, 2500).join(" | ") || "aucun"}\\nTitres et intertitres lus : ${clip(c.headings, 2500).join(" | ") || "aucun"}`).join("\\n\\n");
  const prompt = `Propose ${count} mots-clés d'articles de blog, classés du plus au moins prometteur.

${evidence ? `Ce que les concurrents publient :\\n${evidence}` : "Aucun concurrent lu."}

${suggestions.length ? `Ce que les internautes tapent dans Google autour des thèmes de la marque : ${suggestions.join(" | ")}` : ""}

Déjà couvert par la marque, à ne pas proposer (ni de variante proche) : ${clip([...covered, ...positioned], 3000).join(" ; ") || "rien pour l'instant"}.

Règles :
- le mot-clé est une requête telle qu'on la tape dans Google, en français, 2 à 7 mots, sans nom de marque concurrente ;
- privilégie les requêtes précises (longue traîne) où un article utile peut se classer ;
- « source » vaut « concurrent » quand le sujet vient de ce que publient les concurrents, « suggestion » quand il vient de ce que Google suggère ;
- « competitor » : le domaine du concurrent qui traite le sujet, vide pour une suggestion ;
- « reason » : une phrase qui dit pourquoi ce mot-clé vaut la peine pour cette marque ;
- n'invente aucun volume de recherche ni aucune statistique.`;
  const out = await completeJson<{ opportunities: Opportunity[] }>(system, prompt, SCHEMA, 6000);
  const known = new Set([...covered, ...positioned].map((k) => k.toLowerCase()));
  const seen = new Set<string>();
  return (out.opportunities ?? []).flatMap((o) => {
    const keyword = String(o.keyword ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
    const key = keyword.toLowerCase();
    if (keyword.length < 4 || known.has(key) || seen.has(key)) return [];
    seen.add(key);
    return [{
      keyword, intent: (["informer", "comparer", "acheter"] as const).includes(o.intent) ? o.intent : "informer",
      reason: String(o.reason ?? "").trim().slice(0, 300), source: o.source === "suggestion" ? "suggestion" as const : "concurrent" as const,
      competitor: o.source === "suggestion" ? "" : String(o.competitor ?? "").trim().slice(0, 100),
    }];
  });
}
