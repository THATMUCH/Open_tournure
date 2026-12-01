import Anthropic from "@anthropic-ai/sdk";

let client: Anthropic | null = null;

export function anthropic() {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("ANTHROPIC_API_KEY manquante dans .env.local");
  }
  client ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  return client;
}

export const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

/** Appel simple qui renvoie le texte de la réponse. */
export async function complete(system: string, user: string, maxTokens = 2000) {
  const res = await anthropic().messages.create({
    model: MODEL,
    max_tokens: maxTokens,
    system,
    messages: [{ role: "user", content: user }],
  });
  return res.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
}

/** Appel qui demande une réponse structurée via un outil : le JSON renvoyé est toujours valide. */
export async function completeJson<T>(system: string, user: string, schema: Anthropic.Tool.InputSchema, maxTokens = 8000) {
  const res = await anthropic().messages.create({
    model: MODEL,
    max_tokens: maxTokens,
    system: `${system}\n\nRéponds uniquement en appelant l'outil « repondre ».`,
    messages: [{ role: "user", content: user.replace(/Réponds uniquement avec ce JSON[\s\S]*$/, "").trim() }],
    tools: [{ name: "repondre", description: "Renvoie la réponse structurée.", input_schema: schema }],
  });
  const block = res.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
  if (block && res.stop_reason !== "max_tokens") return block.input as T;
  if (!block) {
    const text = res.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("");
    if (text) return parseJson<T>(text);
  }
  throw new Error(`Réponse IA incomplète (${res.stop_reason}), réessayez`);
}

/** Extrait le premier objet JSON d'une réponse (tolère les blocs ```json). */
export function parseJson<T>(raw: string): T {
  const cleaned = raw.replace(/```json|```/g, "").trim();
  const start = cleaned.search(/[\[{]/);
  const endObj = cleaned.lastIndexOf("}");
  const endArr = cleaned.lastIndexOf("]");
  const end = Math.max(endObj, endArr);
  if (start === -1 || end === -1) throw new Error("Réponse IA illisible");
  return JSON.parse(cleaned.slice(start, end + 1)) as T;
}
