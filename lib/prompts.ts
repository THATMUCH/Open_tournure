import type { ContentLanguage } from "./content-language";
import { contentLanguage } from "./content-language";
import type { BrandProfile, Intent, OutlineItem } from "./types";

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) + "…" : s);
const list = (a: string[], empty = "non précisé") => (a.length ? a.join(", ") : empty);

const INTENT_TEXT: Record<Intent, string> = {
  informer: "s'informer : il veut comprendre ou apprendre à faire quelque chose",
  comparer: "comparer : il hésite entre plusieurs options avant d'acheter",
  acheter: "acheter : il est prêt à passer à l'action",
};

/**
 * Le contexte de marque injecté dans chaque génération.
 * C'est le cœur du produit : un texte qui sonne comme la marque, pas comme une IA.
 */
export function brandContext(p: BrandProfile) {
  const sources = p.sources
    .slice(0, 6)
    .map((s, i) => `<source n="${i + 1}" titre="${s.title}"${s.url ? ` url="${s.url}"` : ""}>\n${clip(s.text, 3500)}\n</source>`)
    .join("\n");
  const examples = p.examples
    .slice(0, 3)
    .map((e, i) => `<exemple n="${i + 1}" titre="${e.title}">\n${clip(e.text, 3000)}\n</exemple>`)
    .join("\n");

  return `<marque nom="${p.name}"${p.site_url ? ` site="${p.site_url}"` : ""}>
<identite>
Ton : ${list(p.tones)}.
Adresse au lecteur : ${p.address === "tu" ? "TUTOIEMENT, partout, titres compris" : "VOUVOIEMENT, partout, titres compris"}.
Mots et expressions à privilégier : ${list(p.words_preferred)}.
Mots et expressions à ne jamais employer : ${list(p.words_avoided)}.
Consignes de la marque : ${p.instructions?.trim() || "aucune"}.
</identite>
<business>
Secteur : ${p.sector || "non précisé"}.
Lecteurs visés : ${p.audience || "non précisé"}.
Offres : ${list(p.offers)}.
Ce qui distingue la marque : ${p.usp || "non précisé"}.
Pages internes à mettre en avant (liens) : ${list(p.priority_pages)}.
</business>
${sources ? `<sources_de_verite>\n${sources}\n</sources_de_verite>` : "<sources_de_verite>aucune</sources_de_verite>"}
${examples ? `<articles_de_reference>\nCes textes montrent la voix de la marque. Imite le rythme, la longueur des phrases et les tournures, jamais le contenu.\n${examples}\n</articles_de_reference>` : ""}
${p.author?.name ? `<auteur>${p.author.name}${p.author.role ? `, ${p.author.role}` : ""}</auteur>` : ""}
</marque>`;
}

export const WRITING_RULES = `Règles d'écriture, non négociables :
- Écris en français naturel, comme un rédacteur de la marque, jamais comme une IA.
- N'invente aucun chiffre, prix, délai, date, nom ou caractéristique produit. Si une information n'est pas dans les sources de vérité, formule sans la préciser.
- Bannis les formules creuses : « dans le monde d'aujourd'hui », « de nos jours », « il est important de noter », « incontournable », « véritable allié », « n'hésitez pas », « en conclusion », « que vous soyez… ».
- Chaque paragraphe apporte une information concrète, un exemple ou un geste précis.
- Phrases courtes à moyennes. Paragraphes de 2 à 4 phrases.
- Pas de tiret cadratin.`;

export function planPrompt(p: BrandProfile, keyword: string, intent: Intent, length: number) {
  if (contentLanguage(p) === "en") return planPromptEn(p, keyword, intent, length);
  const system = `Tu es le rédacteur en chef SEO de la marque décrite ci-dessous. Tu proposes des plans d'articles précis, utiles au lecteur, adaptés à la marque.\n\n${brandContext(p)}`;
  const user = `Mot-clé principal : « ${keyword} »
Le lecteur veut ${INTENT_TEXT[intent]}.
Longueur visée : environ ${length} mots.
Règles de structure de la marque : ${p.seo_rules.faq ? "terminer par une FAQ (H2 « Questions fréquentes » avec 3 à 5 questions en H3)" : "pas de FAQ"}${p.seo_rules.h2_every_300 ? ", un H2 environ tous les 300 mots" : ""}.

Propose :
1. un titre H1 accrocheur qui contient le mot-clé, dans le ton de la marque,
2. un plan de H2 et H3,
3. les sous-thèmes que les meilleurs articles sur ce sujet traitent habituellement,
4. les questions que les internautes se posent sur ce sujet,
5. un meta title (60 caractères maximum) et une meta description (155 caractères maximum).

Réponds uniquement avec ce JSON, sans texte autour :
{"title": "...", "outline": [{"level": 2, "text": "..."}, {"level": 3, "text": "..."}], "subtopics": ["..."], "questions": ["..."], "meta_title": "...", "meta_description": "..."}`;
  return { system, user };
}

export function writePrompt(p: BrandProfile, a: { keyword: string; intent: Intent; length: number; title: string; outline: OutlineItem[]; priority?: string[] }) {
  if (contentLanguage(p) === "en") return writePromptEn(p, a);
  const outline = a.outline.map((o) => `${o.level === 2 ? "##" : "###"} ${o.text}`).join("\n");
  const system = `Tu es le rédacteur de la marque décrite ci-dessous. Tu écris des articles de blog optimisés pour le référencement qui sonnent exactement comme elle.\n\n${brandContext(p)}\n\n${WRITING_RULES}`;
  const user = `Rédige l'article complet.
Titre (H1, ne le répète pas dans le texte) : ${a.title}
Mot-clé principal : « ${a.keyword} ». Place-le dans les 100 premiers mots, puis naturellement, sans bourrage.
Le lecteur veut ${INTENT_TEXT[a.intent]}.
Longueur : entre ${Math.round(a.length * 0.9)} et ${Math.round(a.length * 1.1)} mots, pas davantage. Budget indicatif : environ ${Math.max(60, Math.round(a.length / Math.max(1, a.outline.filter((o) => o.level === 2).length + 1)))} mots par section (introduction comprise). Un article plus court est préférable à un article trop long.

Suis exactement ce plan, dans cet ordre, avec ces intertitres :
${outline}

Cohérence et exactitude :
- aucune contradiction dans l'article : un chiffre, une température, une durée ou une dose donnés une fois restent identiques partout ;
- n'emploie aucun nom de produit, de marque ou d'offre qui ne figure pas dans les offres ou les sources de la marque ci-dessus ;
- n'affirme pas qu'un produit est bio, certifié ou garanti si les sources ne le disent pas ;
- le mot-clé principal s'intègre naturellement, sous des formes variées, sans phrase d'introduction construite autour de lui (« Savoir comment… » est à proscrire)${a.priority?.length ? `.\nMots-clés prioritaires de la marque, à placer là où ils sont pertinents : ${a.priority.join(", ")}` : ""}.

Format : Markdown. Commence directement par un paragraphe d'introduction (sans intertitre). Utilise ## pour les H2 et ### pour les H3. Pas de H1. Pas de commentaire avant ou après l'article.`;
  return { system, user };
}

export function rewritePrompt(p: BrandProfile, passage: string, context: string) {
  if (contentLanguage(p) === "en") return rewritePromptEn(p, passage, context);
  const system = `Tu es le rédacteur de la marque décrite ci-dessous.\n\n${brandContext(p)}\n\n${WRITING_RULES}`;
  const user = `Ce passage d'un article est trop générique, ou emploie un mot que la marque évite :
« ${passage} »

Contexte (paragraphe autour) :
${clip(context, 1500)}

Réécris uniquement ce passage, dans la voix de la marque, avec une information concrète issue des sources si possible. Même longueur environ. Réponds avec le passage réécrit seul, sans guillemets.`;
  return { system, user };
}

export function profileFromSitePrompt(siteText: string, url: string, language: ContentLanguage = "fr") {
  if (language === "en") return profileFromSitePromptEn(siteText, url);
  const system = "Tu analyses le site d'une marque pour pré-remplir son profil de rédaction. Tu n'inventes rien : si une information n'apparaît pas, laisse le champ vide. Si le site est principalement en anglais, mets content_language à \"en\" et rédige les champs en anglais. Sinon content_language vaut \"fr\".";
  const user = `Site : ${url}
Contenu extrait des pages :
${clip(siteText, 14000)}

Réponds uniquement avec ce JSON :
{"name": "nom de la marque", "content_language": "fr ou en", "sector": "secteur en quelques mots", "audience": "à qui s'adresse le site, une phrase", "offers": ["offre 1", "offre 2"], "usp": "ce qui distingue la marque, une phrase", "tones": ["3 adjectifs maximum parmi : Chaleureux, Sensoriel, Pédagogique, Expert, Décontracté, Institutionnel, Rassurant, Direct, Poétique, Technique"], "address": "tu ou vous, selon le site", "words_preferred": ["5 mots ou expressions typiques du site"], "sample": "une phrase d'exemple écrite dans la langue du site"}`;
  return { system, user };
}

const TONE_GLOSSARY = "Chaleureux=warm, Sensoriel=sensory, Pédagogique=educational, Expert=expert, Décontracté=casual, Institutionnel=institutional, Rassurant=reassuring, Direct=direct, Poétique=poetic, Technique=technical";

const INTENT_TEXT_EN: Record<Intent, string> = {
  informer: "learn: they want to understand or learn how to do something",
  comparer: "compare: they are choosing between options before buying",
  acheter: "buy: they are ready to act",
};

function brandContextEn(p: BrandProfile) {
  const sources = p.sources
    .slice(0, 6)
    .map((s, i) => `<source n="${i + 1}" title="${s.title}"${s.url ? ` url="${s.url}"` : ""}>\n${clip(s.text, 3500)}\n</source>`)
    .join("\n");
  const examples = p.examples
    .slice(0, 3)
    .map((e, i) => `<example n="${i + 1}" title="${e.title}">\n${clip(e.text, 3000)}\n</example>`)
    .join("\n");
  const address = p.address === "tu"
    ? "casual, conversational you, including in headings"
    : "professional, respectful you, including in headings";
  return `<brand name="${p.name}"${p.site_url ? ` site="${p.site_url}"` : ""}>
<identity>
Tone labels (keep the stored French ids, apply the meaning: ${TONE_GLOSSARY}): ${list(p.tones, "unspecified")}.
Address the reader with: ${address}.
Words and phrases to prefer: ${list(p.words_preferred, "unspecified")}.
Words and phrases to never use: ${list(p.words_avoided, "unspecified")}.
Brand instructions: ${p.instructions?.trim() || "none"}.
</identity>
<business>
Sector: ${p.sector || "unspecified"}.
Readers: ${p.audience || "unspecified"}.
Offers: ${list(p.offers, "unspecified")}.
What sets the brand apart: ${p.usp || "unspecified"}.
Internal pages to link: ${list(p.priority_pages, "unspecified")}.
</business>
${sources ? `<sources_of_truth>\n${sources}\n</sources_of_truth>` : "<sources_of_truth>none</sources_of_truth>"}
${examples ? `<reference_articles>\nThese texts show the brand voice. Imitate rhythm, sentence length and turns of phrase, never the content.\n${examples}\n</reference_articles>` : ""}
${p.author?.name ? `<author>${p.author.name}${p.author.role ? `, ${p.author.role}` : ""}</author>` : ""}
</brand>`;
}

const WRITING_RULES_EN = `Writing rules, non-negotiable:
- Write natural English, as a writer of this brand, never as an AI.
- Invent no figure, price, delay, date, name or product attribute. If a fact is not in the sources of truth, write without stating it.
- Ban empty formulas: "in today's world", "it is important to note", "game changer", "don't hesitate", "in conclusion", "whether you are…".
- Every paragraph adds a concrete fact, an example or a specific action.
- Short to medium sentences. Paragraphs of 2 to 4 sentences.
- No em dash.`;

function planPromptEn(p: BrandProfile, keyword: string, intent: Intent, length: number) {
  const system = `You are the SEO editor-in-chief of the brand described below. You propose precise article outlines that help the reader and fit the brand.\n\n${brandContextEn(p)}`;
  const user = `Primary keyword: "${keyword}"
The reader wants to ${INTENT_TEXT_EN[intent]}.
Target length: about ${length} words.
Brand structure rules: ${p.seo_rules.faq ? "end with an FAQ (H2 \"Frequently asked questions\" and 3 to 5 questions as H3)" : "no FAQ"}${p.seo_rules.h2_every_300 ? ", about one H2 every 300 words" : ""}.

Propose:
1. a compelling H1 that contains the keyword, in the brand voice,
2. an outline of H2 and H3 headings,
3. the subtopics the best articles on this subject usually cover,
4. the questions people ask about this subject,
5. a meta title (60 characters maximum) and a meta description (155 characters maximum).

Reply with this JSON only, no surrounding text:
{"title": "...", "outline": [{"level": 2, "text": "..."}, {"level": 3, "text": "..."}], "subtopics": ["..."], "questions": ["..."], "meta_title": "...", "meta_description": "..."}`;
  return { system, user };
}

function writePromptEn(p: BrandProfile, a: { keyword: string; intent: Intent; length: number; title: string; outline: OutlineItem[]; priority?: string[] }) {
  const outline = a.outline.map((o) => `${o.level === 2 ? "##" : "###"} ${o.text}`).join("\n");
  const system = `You are the writer of the brand described below. You write search-optimized blog articles that sound exactly like the brand.\n\n${brandContextEn(p)}\n\n${WRITING_RULES_EN}`;
  const user = `Write the full article in English.
Title (H1, do not repeat it in the body): ${a.title}
Primary keyword: "${a.keyword}". Place it in the first 100 words, then naturally, without stuffing.
The reader wants to ${INTENT_TEXT_EN[a.intent]}.
Length: between ${Math.round(a.length * 0.9)} and ${Math.round(a.length * 1.1)} words, no more. Indicative budget: about ${Math.max(60, Math.round(a.length / Math.max(1, a.outline.filter((o) => o.level === 2).length + 1)))} words per section (introduction included). A shorter article is better than one that runs long.

Follow this outline exactly, in this order, with these headings:
${outline}

Consistency and accuracy:
- no contradiction: a figure, temperature, duration or dose given once stays the same everywhere;
- use no product, brand or offer name that is not in the offers or sources above;
- do not claim a product is organic, certified or guaranteed unless the sources say so;
- the primary keyword fits naturally, in varied forms, without an introduction built around it${a.priority?.length ? `.\nPriority brand keywords, placed where they are relevant: ${a.priority.join(", ")}` : ""}.

Format: Markdown. Start directly with an introduction paragraph (no heading). Use ## for H2 and ### for H3. No H1. No comment before or after the article.`;
  return { system, user };
}

function rewritePromptEn(p: BrandProfile, passage: string, context: string) {
  const system = `You are the writer of the brand described below.\n\n${brandContextEn(p)}\n\n${WRITING_RULES_EN}`;
  const user = `This passage is too generic, or uses a word the brand avoids:
"${passage}"

Surrounding context:
${clip(context, 1500)}

Rewrite only this passage, in the brand voice, with a concrete fact from the sources when possible. About the same length. Reply with the rewritten passage alone, without quotes.`;
  return { system, user };
}

function profileFromSitePromptEn(siteText: string, url: string) {
  const system = "You analyse a brand website to prefill its writing profile. Invent nothing: if a fact is not on the site, leave the field empty. If the site is mainly French, set content_language to \"fr\" and write the fields in French. Otherwise content_language is \"en\".";
  const user = `Site: ${url}
Extracted page content:
${clip(siteText, 14000)}

Reply with this JSON only:
{"name": "brand name", "content_language": "fr or en", "sector": "sector in a few words", "audience": "who the site speaks to, one sentence", "offers": ["offer 1", "offer 2"], "usp": "what sets the brand apart, one sentence", "tones": ["at most 3 ids from: Chaleureux, Sensoriel, Pédagogique, Expert, Décontracté, Institutionnel, Rassurant, Direct, Poétique, Technique"], "address": "tu or vous, tu if the site is casual", "words_preferred": ["5 words or phrases typical of the site"], "sample": "one sample sentence in the site language"}`;
  return { system, user };
}
