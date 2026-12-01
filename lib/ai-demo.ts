import type { AiClient, AiModel, JsonSchema } from "./ai";

const isEnglish = (system: string, user: string) =>
  /^\s*You\b/i.test(system) || /\bMain keyword:|Propose\b|Write\b|Language\b/i.test(user);

function extractKeyword(user: string): string {
  const m =
    user.match(/Mot-cl[ée]\s+principal\s*:\s*[«"]([^»"]+)[»"]/i) ??
    user.match(/Main\s+keyword\s*:\s*[«"]([^»"]+)[»"]/i) ??
    user.match(/[«"]([^»"\n]{2,80})[»"]/);
  return m?.[1]?.trim() || "stratégie éditoriale";
}

function extractOutline(user: string): string[] {
  return user
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => /^#{2,3}\s+/.test(l));
}

function extractNetworks(user: string): string[] {
  const found = (["linkedin", "instagram", "facebook", "x"] as const).filter((n) =>
    new RegExp(`\\b${n}\\b`, "i").test(user),
  );
  return found.length ? found : ["linkedin"];
}

function buildPlan(keyword: string, en: boolean) {
  if (en) {
    return {
      title: `${keyword}: a practical guide for teams`,
      meta_title: `${keyword} — practical guide`,
      meta_description: `Learn how to apply ${keyword} step by step with concrete examples and clear criteria.`,
      outline: [
        { level: 2, text: `Why ${keyword} matters for your audience` },
        { level: 2, text: `How to set up ${keyword} step by step` },
        { level: 3, text: "Prepare your goals and baseline" },
        { level: 3, text: "Common pitfalls to avoid" },
        { level: 2, text: "Frequently asked questions" },
        { level: 3, text: `How long does ${keyword} take to show results?` },
        { level: 3, text: `Who should own ${keyword} in a small team?` },
      ],
      subtopics: [
        `Key benefits of ${keyword}`,
        "Measuring outcomes without vanity metrics",
        "Checklist before launching",
      ],
      questions: [
        `What budget is realistic for ${keyword}?`,
        `Can small teams run ${keyword} without dedicated tooling?`,
      ],
    };
  }
  return {
    title: `${keyword} : guide pratique pour passer à l’action`,
    meta_title: `${keyword} — guide pratique`,
    meta_description: `Méthode concrète, critères de choix et erreurs à éviter autour de ${keyword}.`,
    outline: [
      { level: 2, text: `Comprendre les enjeux autour de ${keyword}` },
      { level: 2, text: `Mettre en place ${keyword} étape par étape` },
      { level: 3, text: "Poser un cadre clair dès le départ" },
      { level: 3, text: "Les erreurs fréquentes à éviter" },
      { level: 2, text: "Questions fréquentes" },
      { level: 3, text: `Combien de temps faut-il pour voir des résultats avec ${keyword} ?` },
      { level: 3, text: `Comment adapter ${keyword} à une petite équipe ?` },
    ],
    subtopics: [
      `Critères concrets pour réussir ${keyword}`,
      "Indicateurs utiles à suivre chaque mois",
      "Points de vigilance avant de démarrer",
    ],
    questions: [
      `Quel rythme tenir sur ${keyword} ?`,
      `Faut-il des outils spécialisés pour démarrer ${keyword} ?`,
    ],
  };
}

function buildArticle(keyword: string, headings: string[], en: boolean): string {
  const list = headings.length
    ? headings
    : en
      ? [`## Why ${keyword} matters`, `## How to apply ${keyword} step by step`, "## Key takeaways"]
      : [`## Comprendre ${keyword}`, `## Mettre en pratique ${keyword}`, "## L’essentiel à retenir"];

  const intro = en
    ? `Getting started with ${keyword} works best when every step connects directly to a concrete reader need. Rather than guessing what to publish next, teams gain momentum by working from verified brand examples and clear editorial rules.\n\n`
    : `Aborder ${keyword} donne de meilleurs résultats lorsqu’on part des questions concrètes de vos lecteurs. En s’appuyant sur des exemples vérifiés et une ligne éditoriale claire, chaque contenu devient directement utile.\n\n`;

  const body = list
    .map((h) => {
      const clean = h.replace(/^#{2,3}\s+/, "");
      if (en) {
        return `${h}\n\nFocusing on ${clean.toLowerCase()} helps keep ${keyword} grounded in real workflows. Start with one measurable objective, document your decisions, and review the outcome with your readers in mind.\n\nA short checklist makes this repeatable across future drafts while keeping the brand voice consistent.`;
      }
      return `${h}\n\nTravailler sur « ${clean} » permet d’ancrer ${keyword} dans des cas concrets. Définissez un objectif précis, appuyez chaque point sur un exemple réel et vérifiez que le ton reste fidèle à votre marque.\n\nUne relecture rapide suffit ensuite pour garder une structure claire et utile de bout en bout.`;
    })
    .join("\n\n");

  return `${intro}${body}\n`;
}

/** Client IA de démonstration hors ligne (activé uniquement avec AI_DEMO_MODE=1). */
export function demoClient(model: AiModel): AiClient {
  return {
    model,
    async complete(system, user) {
      const en = isEnglish(system, user);
      if (/"offers"\s*:/.test(user) || /words_preferred/i.test(user)) {
        return JSON.stringify(
          en
            ? {
                name: "Demo Studio",
                sector: "Editorial consulting & SaaS",
                audience: "Founders and marketing leads at B2B teams",
                offers: ["Editorial strategy", "Brand voice guidelines", "SEO content audits"],
                usp: "Clear, field-tested writing without generic filler.",
                tones: ["Direct", "Practical", "Warm"],
                address: "vous",
                words_preferred: ["concrete", "verified", "workflow", "clarity"],
                sample: "Good writing respects the reader’s time and gives one usable idea per paragraph.",
              }
            : {
                name: "Atelier Démo",
                sector: "Conseil éditorial et logiciel",
                audience: "Dirigeants et responsables marketing en PME",
                offers: ["Stratégie éditoriale", "Ligne de marque", "Audit de contenu SEO"],
                usp: "Des textes précis, relus et ancrés dans le réel, sans formules creuses.",
                tones: ["Direct", "Concret", "Chaleureux"],
                address: "vous",
                words_preferred: ["concret", "vérifié", "clarté", "méthode"],
                sample: "Un bon article va droit au but et respecte le temps de celui qui le lit.",
              },
        );
      }

      const quoted = user.match(/[«"]([^»"\n]+)[»"]/)?.[1]?.trim();
      if (en) {
        return quoted
          ? `Here is a clearer, concrete version: ${quoted} (adapted in demo mode to match your brand voice).`
          : "Here is a direct, concrete rewrite aligned with your brand guidelines (demo mode).";
      }
      return quoted
        ? `Version plus directe et concrète : ${quoted} (reformulée en mode démo selon le ton de la marque).`
        : "Passage reformulé dans un ton direct, clair et fidèle à votre marque (mode démo).";
    },

    async completeJson<T>(system: string, user: string, schema: JsonSchema) {
      const en = isEnglish(system, user);
      const props = (schema.properties ?? {}) as Record<string, unknown>;
      const keyword = extractKeyword(user);

      if ("style" in props && "mood" in props) {
        return (
          en
            ? {
                style: "Illustration éditoriale",
                mood: "Warm calm clarity",
                avoid: ["generic stock handshakes", "brand logos", "cluttered text"],
                notes: "Use clean shapes, soft natural light, and generous negative space.",
              }
            : {
                style: "Illustration éditoriale",
                mood: "Chaleureux, sobre, lumineux",
                avoid: ["poignées de main génériques", "logos de marques", "texte dans l’image"],
                notes: "Privilégier des formes simples, une lumière douce et de larges respirations.",
              }
        ) as T;
      }

      if ("outline" in props && "subtopics" in props) {
        return buildPlan(keyword, en) as T;
      }

      if ("posts" in props) {
        const networks = extractNetworks(user);
        return {
          posts: networks.map((network) => ({
            network,
            content: en
              ? `[Demo · ${network}] We just published a practical guide on ${keyword}. Key takeaway: start small, stay consistent, and share real examples.`
              : `[Démo · ${network}] Nous publions aujourd’hui un guide pratique sur ${keyword} : méthode concrète, critères utiles et erreurs à éviter.`,
          })),
        } as T;
      }

      if ("topics" in props) {
        return {
          topics: [
            {
              keyword,
              intent: "informer",
              title: en ? `Understanding ${keyword} in practice` : `Comprendre ${keyword} sans jargon`,
              reason: en ? "Builds a clear foundation for readers discovering the topic." : "Pose les bases pour les lecteurs qui découvrent le sujet.",
            },
            {
              keyword: en ? `compare ${keyword} options` : `comparer ${keyword}`,
              intent: "comparer",
              title: en ? `How to choose the right ${keyword} approach` : `Comment choisir la bonne approche pour ${keyword}`,
              reason: en ? "Helps buyers evaluate trade-offs before deciding." : "Aide les prospects à comparer les critères avant de décider.",
            },
          ],
        } as T;
      }

      if ("opportunities" in props) {
        return {
          opportunities: [
            {
              keyword: en ? `${keyword} checklist` : `checklist ${keyword}`,
              intent: "informer",
              reason: en ? "Actionable long-tail query with clear reader intent." : "Requête longue traîne actionnable, idéale pour un premier article.",
              source: "suggestion",
              competitor: "",
            },
            {
              keyword: en ? `best ${keyword} workflow` : `méthode ${keyword} pme`,
              intent: "comparer",
              reason: en ? "Covers comparison intent not yet addressed on the site." : "Répond à un besoin de comparaison encore absent du site.",
              source: "suggestion",
              competitor: "",
            },
          ],
        } as T;
      }

      if ("prompt" in props && "alt" in props) {
        return {
          prompt: `Minimal editorial illustration representing ${keyword}, soft daylight, clean composition, high contrast, subtle textures.`,
          alt: en ? `Editorial illustration about ${keyword}` : `Illustration éditoriale sur ${keyword}`,
        } as T;
      }

      return {} as T;
    },

    async stream(system, user, _maxTokens, onText) {
      const en = isEnglish(system, user);
      const keyword = extractKeyword(user);
      const full = buildArticle(keyword, extractOutline(user), en);
      const chunks = full.match(/.{1,60}(\s+|$)/gs) ?? [full];
      for (const chunk of chunks) {
        onText?.(chunk);
        await new Promise((r) => setTimeout(r, 10));
      }
      return { text: full, truncated: false };
    },
  };
}
