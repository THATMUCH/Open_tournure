import { contentLanguage } from "./content-language";
import { writingRules, brandContext } from "./prompts";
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
const LINK_PLACEHOLDER_EN = "[article link]";

const BRIEFS_EN: Record<NetworkId, string> = {
  linkedin: "900 to 1,300 characters. A first line that stands alone, paragraphs of one or two sentences separated by a blank line, one concrete idea from the article, an invitation to read, 3 hashtags at the end. Professional tone, no emoji or a single one.",
  instagram: "500 to 900 characters for the caption. A hook, 2 or 3 short paragraphs, a few emojis matched to the brand voice, \"link in bio\" instead of a clickable link, then 8 to 12 hashtags on one line.",
  facebook: "300 to 600 characters. Warm and direct, a question or a concrete promise, the article link, 0 to 2 hashtags.",
  x: "280 characters at most, link included (a link counts as 23 characters). One strong idea, a hook sentence, 1 or 2 hashtags at most.",
};

export function socialPrompt(profile: BrandProfile, article: Pick<Article, "title" | "keyword" | "content_md" | "meta_description" | "published_url">, networks: NetworkId[], instruction?: string) {
  const english = contentLanguage(profile.content_language) === "en";
  const link = article.published_url || (english ? LINK_PLACEHOLDER_EN : LINK_PLACEHOLDER);
  const system = english
    ? `You are the community manager of the brand described below. You write social posts that make people want to read one of its articles, and that sound like the brand.\n\n${brandContext(profile)}\n\n${writingRules(profile)}\nSocial rules:\n- the article is your only source: invent no figure, result, quote or promise that is not in it;\n- each post is written for its network, not copied from another;\n- no "click here", no "discover our new article": say what the reader will find;\n- the article link is written exactly: ${link}`
    : `Tu es le community manager de la marque décrite ci-dessous. Tu écris des publications pour les réseaux sociaux qui donnent envie de lire l'un de ses articles, et qui sonnent comme la marque.\n\n${brandContext(profile)}\n\n${writingRules(profile)}\nRègles propres aux réseaux sociaux :\n- l'article est ta seule source : n'invente aucun chiffre, résultat, citation ni promesse qui n'y figure pas ;\n- chaque publication est écrite pour son réseau, pas copiée d'un réseau à l'autre ;\n- pas de « cliquez ici », pas de « découvrez notre nouvel article » : dis ce que le lecteur y trouvera ;\n- le lien de l'article s'écrit exactement : ${link}`;
  const user = english
    ? `Article: "${article.title}" (keyword: ${article.keyword}).
${article.meta_description ? `Summary: ${article.meta_description}\n` : ""}Article text:
${article.content_md.slice(0, 6000)}

Write one post for each of these networks:
${networks.map((n) => `- ${n}: ${BRIEFS_EN[n]}`).join("\n")}
${instruction?.trim() ? `\nClient instruction: ${instruction.trim()}\n` : ""}`
    : `Article : « ${article.title} » (mot-clé : ${article.keyword}).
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
