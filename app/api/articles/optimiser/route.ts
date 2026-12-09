import { aiFor } from "@/lib/ai";
import { api, fail } from "@/lib/api";
import { suggestRewrites, type SectionRewrite } from "@/lib/optimise";
import { optimiseBody } from "@/lib/schemas";

export const POST = api({ body: optimiseBody, limit: ["optimise", 20, 3600] }, async ({ supabase, body }) => {
  const local = suggestRewrites(body.markdown, body.terms, body.language);
  if (process.env.AI_DEMO_MODE === "1" || !local.length) return Response.json({ suggestions: local, source: "rules" });
  try {
    const ai = await aiFor(supabase);
    const en = body.language === "en";
    const system = en
      ? "You rewrite one section at a time in the brand voice. You return JSON only."
      : "Tu réécris une section à la fois, dans la voix de la marque. Tu réponds uniquement en JSON.";
    const user = en
      ? `Missing terms: ${body.terms.filter((t) => t.status !== "ok").map((t) => t.term).join(", ")}.\nArticle:\n${body.markdown.slice(0, 8000)}\nReturn {"rewrites":[{"heading":"...","before":"exact section text","after":"rewritten section"}]}`
      : `Termes manquants : ${body.terms.filter((t) => t.status !== "ok").map((t) => t.term).join(", ")}.\nArticle :\n${body.markdown.slice(0, 8000)}\nRéponds {"rewrites":[{"heading":"...","before":"texte exact de la section","after":"section réécrite"}]}`;
    const parsed = await ai.completeJson<{ rewrites?: { heading?: string; before?: string; after?: string }[] }>(system, user, {
      type: "object",
      properties: { rewrites: { type: "array" } },
    });
    const suggestions: SectionRewrite[] = (parsed.rewrites ?? [])
      .filter((row) => row.before && row.after && body.markdown.includes(row.before) && row.before !== row.after)
      .slice(0, 4)
      .map((row, i) => ({ id: `ai-${i}`, heading: row.heading || "", before: row.before!, after: row.after!, terms: [] }));
    if (!suggestions.length) return Response.json({ suggestions: local, source: "rules" });
    return Response.json({ suggestions, source: "model" });
  } catch (error) {
    console.error("[optimise]", error);
    if (!local.length) return fail(502, "Optimisation impossible");
    return Response.json({ suggestions: local, source: "rules" });
  }
});
