import { WRITING_RULES, brandContext } from "./prompts";
import type { Article, BrandProfile } from "./types";

export const NETWORK_IDS = ["linkedin", "instagram", "facebook", "x"] as const;
export type NetworkId = (typeof NETWORK_IDS)[number];

export const NETWORKS: Record<NetworkId, { label: string; max: number; brief: string }> = {
  linkedin: { label: "LinkedIn", max: 3000, brief: "900 à 1 300 caractères. Une première ligne d'accroche qui se suffit à elle-même, des paragraphes d'une à deux phrases séparés par une ligne vide, une idée concrète tirée de l'article, une invitation à lire, 3 hashtags à la fin. Ton professionnel, sans emoji ou un seul." },
  instagram: { label: "Instagram", max: 2200, brief: "500 à 900 caractères pour la légende. Une accroche, 2 à 3 courts paragraphes, quelques emojis dosés selon le ton de la marque, « lien dans la bio » à la place d'un lien cliquable, puis 8 à 12 hashtags sur une ligne." },
  facebook: { label: "Facebook", max: 3000, brief: "300 à 600 caractères. Ton chaleureux et direct, une question ou une promesse concrète, le lien de l'article, 0 à 2 hashtags." },
  x: { label: "X", max: 280, brief: "280 caractères au maximum, lien compris (un lien compte pour 23 caractères). Une idée forte, une phrase d'accroche, 1 à 2 hashtags au plus." },
};

export const SOCIAL_SCHEMA = {
  type: "object" as const,
  properties: {
    posts: {
      type: "array",
      items: {
        type: "object",
        properties: { network: { type: "string", enum: [...NETWORK_IDS] }, content: { type: "string" } },
        required: ["network", "content"],
      },
    },
  },
  required: ["posts"],
};

/** Lien à placer dans les publications : celui de l'article en ligne, sinon un repère à remplacer. */
export const LINK_PLACEHOLDER = "[lien de l'article]";

export function socialPrompt(profile: BrandProfile, article: Pick<Article, "title" | "keyword" | "content_md" | "meta_description" | "published_url">, networks: NetworkId[], instruction?: string) {
  const link = article.published_url || LINK_PLACEHOLDER;
  const system = `Tu es le community manager de la marque décrite ci-dessous. Tu écris des publications pour les réseaux sociaux qui donnent envie de lire l'un de ses articles, et qui sonnent comme la marque.\n\n${brandContext(profile)}\n\n${WRITING_RULES}\nRègles propres aux réseaux sociaux :\n- l'article est ta seule source : n'invente aucun chiffre, résultat, citation ni promesse qui n'y figure pas ;\n- chaque publication est écrite pour son réseau, pas copiée d'un réseau à l'autre ;\n- pas de « cliquez ici », pas de « découvrez notre nouvel article » : dis ce que le lecteur y trouvera ;\n- le lien de l'article s'écrit exactement : ${link}`;
  const user = `Article : « ${article.title} » (mot-clé : ${article.keyword}).
${article.meta_description ? `Résumé : ${article.meta_description}\n` : ""}Texte de l'article :
${article.content_md.slice(0, 6000)}

Écris une publication pour chacun de ces réseaux :
${networks.map((n) => `- ${n} : ${NETWORKS[n].brief}`).join("\n")}
${instruction?.trim() ? `\nConsigne du client : ${instruction.trim()}\n` : ""}`;
  return { system, user };
}

/** Garde un texte par réseau demandé, nettoyé, et ramené à la limite du réseau (X surtout). */
export function normalizePosts(posts: { network: string; content: string }[], networks: NetworkId[]) {
  const out = new Map<NetworkId, string>();
  for (const p of posts ?? []) {
    const n = p?.network as NetworkId;
    if (!networks.includes(n) || out.has(n) || typeof p.content !== "string") continue;
    let text = p.content.replace(/\u0000/g, "").replace(/\r/g, "").trim();
    const max = NETWORKS[n].max;
    if (text.length > max) {
      // Coupe à la dernière phrase entière qui tient, sinon au dernier mot
      const cut = text.slice(0, max);
      const sentence = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "), cut.lastIndexOf("\n"));
      text = (sentence > max * 0.5 ? cut.slice(0, sentence + 1) : cut.slice(0, cut.lastIndexOf(" ")).trimEnd() + "…").trim();
    }
    if (text) out.set(n, text);
  }
  return [...out.entries()].map(([network, content]) => ({ network, content }));
}
