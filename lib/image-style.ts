import type { AiClient } from "./ai";
import type { ContentLanguage } from "./content-language";
import { extractBrandColors } from "./brand-colors";
import { fetchPage } from "./fetch-page";
import type { ImageStyle } from "./types";

export const IMAGE_STYLES = ["Photo réaliste", "Illustration éditoriale", "Flat design", "3D douce", "Aquarelle", "Minimaliste", "Dessin au trait", "Collage"];

const SCHEMA = {
  type: "object" as const,
  properties: {
    style: { type: "string" },
    mood: { type: "string" },
    avoid: { type: "array", items: { type: "string" } },
    notes: { type: "string" },
  },
  required: ["style", "mood", "avoid", "notes"],
};

/**
 * Propose un style d'image à partir du site de la marque : les couleurs viennent de ses feuilles de style,
 * le style, l'ambiance et les interdits sont déduits de son contenu par Claude.
 */
export async function suggestImageStyle(ai: AiClient, siteUrl: string, siteText?: string, language: ContentLanguage = "fr"): Promise<ImageStyle> {
  const [colors, text] = await Promise.all([
    extractBrandColors(siteUrl).catch(() => [] as string[]),
    siteText ? Promise.resolve(siteText) : fetchPage(siteUrl, 3500).then((p) => p.text),
  ]);
  const english = language === "en";
  const out = await ai.completeJson<{ style: string; mood: string; avoid: string[]; notes: string }>(
    english
      ? "You are an art director. You infer a brand's visual direction from its website, and you invent nothing that is not there."
      : "Tu es directeur artistique. Tu déduis la direction visuelle d'une marque à partir du contenu de son site, sans rien inventer de ce qui n'y apparaît pas.",
    english
      ? `Site content ${siteUrl}:
${text.slice(0, 3500)}
${colors.length ? `\nBrand colours found on the site: ${colors.join(", ")}.` : ""}

Propose an image guideline for its blog articles:
- "style": pick the best match from: ${IMAGE_STYLES.join(", ")}; otherwise a short description of 12 words at most.
- "mood": the mood in 3 or 4 English words.
- "avoid": 2 to 4 things not to show, in English (for example "faces", "brand logos"), suited to the sector.
- "notes": one free sentence in English that keeps later images consistent with the brand.`
      : `Contenu du site ${siteUrl} :
${text.slice(0, 3500)}
${colors.length ? `\nCouleurs de la marque relevées sur le site : ${colors.join(", ")}.` : ""}

Propose une charte d'images pour illustrer ses articles de blog :
- "style" : choisis le plus adapté parmi : ${IMAGE_STYLES.join(", ")} ; sinon une courte description de 12 mots au maximum (par exemple « illustration vectorielle aux formes arrondies »).
- "mood" : l'ambiance en 3 ou 4 mots, en français.
- "avoid" : 2 à 4 choses à ne pas montrer, en français (par exemple « visages », « logos de marques »), adaptées au secteur.
- "notes" : une consigne libre en une phrase, en français, qui aide à rester cohérent avec la marque.`,
    SCHEMA, 1200,
  );
  const style = IMAGE_STYLES.find((s) => s.toLowerCase() === out.style.trim().toLowerCase()) ?? out.style.trim().slice(0, 160);
  return { style, palette: colors, mood: out.mood.trim().slice(0, 120), avoid: (out.avoid ?? []).map((a) => a.trim()).filter(Boolean).slice(0, 6), notes: out.notes.trim().slice(0, 300), aspect: "16:9" };
}
