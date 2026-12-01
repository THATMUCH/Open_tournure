import type { AiClient } from "./ai";
import { contentLanguage } from "./content-language";
import type { Article, BrandProfile, ImageStyle } from "./types";

export const IMAGE_MODEL = process.env.GOOGLE_IMAGE_MODEL || "gemini-3.1-flash-image";

const ASPECTS = ["16:9", "4:3", "1:1"] as const;
const ENDPOINT = (model: string) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

const SCHEMA = {
  type: "object" as const,
  properties: { prompt: { type: "string" }, alt: { type: "string" } },
  required: ["prompt", "alt"],
};

function styleBrief(s: ImageStyle) {
  return [
    s.style && `Visual style: ${s.style}.`,
    s.palette?.length && `Brand colours to use: ${s.palette.join(", ")}.`,
    s.mood && `Mood: ${s.mood}.`,
    s.avoid?.length && `Never show: ${s.avoid.join(", ")}.`,
    s.notes && `Extra guidelines: ${s.notes}.`,
  ].filter(Boolean).join("\n") || "No imposed style: choose a clean, modern editorial illustration.";
}

/** Asks the model for an image prompt in the brand style, and alt text in the article language. */
export async function imagePrompt(ai: AiClient, profile: BrandProfile, article: Pick<Article, "title" | "keyword" | "content_md">, instruction?: string, section?: { heading: string; text: string }) {
  const style = profile.image_style ?? {};
  const english = contentLanguage(profile.content_language) === "en";
  const system = english
    ? `You are an art director. You write prompts for an image model, to illustrate a blog article by the brand "${profile.name}" (sector: ${profile.sector || "not specified"}).`
    : `Tu es directeur artistique. Tu écris des prompts pour un modèle de génération d'images, afin d'illustrer un article de blog de la marque « ${profile.name} » (secteur : ${profile.sector || "non précisé"}).`;
  const user = english
    ? `Article: "${article.title}" (keyword: ${article.keyword}).
${section ? `This image illustrates the section "${section.heading}":\n${section.text}\n` : `Start of the article:\n${article.content_md.slice(0, 1200)}\n`}
Visual guidelines:
${styleBrief(style)}
${instruction?.trim() ? `\nClient instruction for this image: ${instruction.trim()}\n` : ""}
Write:
- "prompt": an English prompt, 60 to 120 words, describing a precise scene or visual metaphor tied to the article, with the style, colours and mood of the guidelines. No text, letters, numbers, logos or watermark in the image.
- "alt": English alt text, 125 characters maximum, describing what is visible, not starting with "image of".`
    : `Article : « ${article.title} » (mot-clé : ${article.keyword}).
${section ? `Cette image illustre la section « ${section.heading} » de l'article :\n${section.text}\n` : `Début de l'article :\n${article.content_md.slice(0, 1200)}\n`}
Charte visuelle de la marque :
${styleBrief(style)}
${instruction?.trim() ? `\nConsigne du client pour cette image : ${instruction.trim()}\n` : ""}
Écris :
- "prompt" : un prompt en anglais, 60 à 120 mots, qui décrit une scène ou une métaphore visuelle précise liée au sujet de l'article, avec le style, les couleurs et l'ambiance de la charte. Pas de texte, de lettres, de chiffres, de logos ni de filigrane dans l'image.
- "alt" : le texte alternatif en français, 125 caractères maximum, qui décrit ce que l'on voit, sans commencer par « image de ».`;
  const out = await ai.completeJson<{ prompt: string; alt: string }>(system, user, SCHEMA, 1500);
  const prompt = `${out.prompt.trim()}\n\nStrictly no text, no letters, no numbers, no words, no logos and no watermark anywhere in the image.`;
  return { prompt, alt: out.alt.trim().slice(0, 125) };
}

/** Génère une image avec l'API Gemini. Renvoie le fichier et son type. */
export async function generateImage(prompt: string, aspect: ImageStyle["aspect"] = "16:9") {
  const key = process.env.GOOGLE_AI_API_KEY;
  if (!key) throw new Error("GOOGLE_AI_API_KEY manquante dans .env.local");
  const res = await fetch(ENDPOINT(IMAGE_MODEL), {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: ASPECTS.includes(aspect as (typeof ASPECTS)[number]) ? aspect : "16:9" } },
    }),
    signal: AbortSignal.timeout(90000),
  });
  const data = (await res.json().catch(() => ({}))) as {
    error?: { message?: string };
    promptFeedback?: { blockReason?: string };
    candidates?: { finishReason?: string; content?: { parts?: { inlineData?: { mimeType: string; data: string } }[] } }[];
  };
  if (!res.ok) throw new Error(`Google a refusé la demande (${res.status}) : ${data.error?.message?.slice(0, 160) ?? "erreur inconnue"}`);
  const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!part?.inlineData) {
    const why = data.promptFeedback?.blockReason ?? data.candidates?.[0]?.finishReason;
    throw new Error(`Google n'a pas renvoyé d'image${why ? ` (${why})` : ""}. Reformulez la consigne ou réessayez.`);
  }
  const mime = part.inlineData.mimeType || "image/png";
  return { buffer: Buffer.from(part.inlineData.data, "base64"), mime, ext: mime.includes("jpeg") ? "jpg" : mime.includes("webp") ? "webp" : "png" };
}
