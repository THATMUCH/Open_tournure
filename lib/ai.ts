import Anthropic from "@anthropic-ai/sdk";
import type { SupabaseClient } from "@supabase/supabase-js";
import { demoClient } from "./ai-demo";
import { guardTextCall } from "./spend";

/** Schéma JSON décrivant la réponse attendue (paramètres d'un outil). */
export type JsonSchema = Record<string, unknown>;

type ProviderId = "anthropic" | "openai" | "gemini" | "mistral" | "compatible" | "demo";

type ProviderDef = {
  id: ProviderId;
  label: string;
  /** Protocole : API Anthropic native, ou API de chat compatible OpenAI. */
  protocol: "anthropic" | "openai";
  keyEnv: string;
  baseURL: () => string | undefined;
  defaults: string[];
  modelsEnv: string;
};

const PROVIDERS: ProviderDef[] = [
  {
    id: "anthropic", label: "Anthropic", protocol: "anthropic", keyEnv: "ANTHROPIC_API_KEY",
    baseURL: () => undefined, defaults: ["claude-sonnet-5-5", "claude-opus-5-5"], modelsEnv: "ANTHROPIC_MODELS",
  },
  {
    id: "openai", label: "OpenAI", protocol: "openai", keyEnv: "OPENAI_API_KEY",
    baseURL: () => "https://api.openai.com/v1", defaults: ["gpt-4.1", "gpt-4.1-mini"], modelsEnv: "OPENAI_MODELS",
  },
  {
    id: "gemini", label: "Google Gemini", protocol: "openai", keyEnv: "GOOGLE_AI_API_KEY",
    baseURL: () => "https://generativelanguage.googleapis.com/v1beta/openai", defaults: ["gemini-2.5-pro", "gemini-2.5-flash"], modelsEnv: "GEMINI_MODELS",
  },
  {
    id: "mistral", label: "Mistral AI", protocol: "openai", keyEnv: "MISTRAL_API_KEY",
    baseURL: () => "https://api.mistral.ai/v1", defaults: ["mistral-large-latest", "mistral-small-latest"], modelsEnv: "MISTRAL_MODELS",
  },
  {
    id: "compatible", label: "Endpoint compatible OpenAI", protocol: "openai", keyEnv: "OPENAI_COMPATIBLE_API_KEY",
    baseURL: () => process.env.OPENAI_COMPATIBLE_BASE_URL?.trim() || undefined, defaults: [], modelsEnv: "OPENAI_COMPATIBLE_MODELS",
  },
];

export type AiModel = { id: string; providerId: ProviderId; providerLabel: string };

function modelsOf(p: ProviderDef): string[] {
  const fromEnv = process.env[p.modelsEnv]?.split(",").map((m) => m.trim()).filter(Boolean);
  return fromEnv?.length ? fromEnv : p.defaults;
}

function providerReady(p: ProviderDef): boolean {
  if (p.id === "compatible") return Boolean(p.baseURL() && modelsOf(p).length);
  return Boolean(process.env[p.keyEnv]?.trim());
}

const DEMO_MODEL: AiModel = { id: "demo-local", providerId: "demo", providerLabel: "Mode démo (sans clé)" };

const demoEnabled = () => process.env.AI_DEMO_MODE?.trim() === "1";

/** Modèles utilisables sur ce serveur : ceux dont le fournisseur a une clé (ou un endpoint) configuré. */
export function availableModels(): AiModel[] {
  const all = PROVIDERS.filter(providerReady).flatMap((p) =>
    modelsOf(p).map((id) => ({ id, providerId: p.id, providerLabel: p.label })),
  );
  if (demoEnabled()) all.push(DEMO_MODEL);
  return all.filter((m, i) => all.findIndex((x) => x.id === m.id) === i);
}

/** Modèle par défaut du serveur : AI_DEFAULT_MODEL, sinon ANTHROPIC_MODEL, sinon le premier disponible. */
export function defaultModel(): AiModel {
  const models = availableModels();
  if (!models.length) {
    throw new Error("Aucun modèle IA configuré : renseignez une clé (ANTHROPIC_API_KEY, OPENAI_API_KEY, GOOGLE_AI_API_KEY ou MISTRAL_API_KEY), OPENAI_COMPATIBLE_BASE_URL ou AI_DEMO_MODE=1.");
  }
  const preferred = process.env.AI_DEFAULT_MODEL?.trim() || process.env.ANTHROPIC_MODEL?.trim();
  return models.find((m) => m.id === preferred) ?? models[0];
}

/** Modèle choisi par le compte, ou le modèle par défaut si le choix n'est plus disponible sur ce serveur. */
export function resolveModel(choice?: string | null): AiModel {
  return availableModels().find((m) => m.id === choice) ?? defaultModel();
}

export type AiClient = {
  model: AiModel;
  /** Texte libre. */
  complete(system: string, user: string, maxTokens?: number): Promise<string>;
  /** Réponse structurée, valide selon le schéma. */
  completeJson<T>(system: string, user: string, schema: JsonSchema, maxTokens?: number): Promise<T>;
  /** Flux de texte : `onText` reçoit chaque morceau. `truncated` indique une réponse coupée par la limite de tokens. */
  stream(system: string, user: string, maxTokens: number, onText?: (delta: string) => void): Promise<{ text: string; truncated: boolean }>;
};

const JSON_TOOL = "repondre";
const JSON_INSTRUCTION = `\n\nRéponds uniquement en appelant l'outil « ${JSON_TOOL} ».`;
const REQUEST_TIMEOUT_MS = 150_000;

export type AiScope = { profileId?: string; articleId?: string };

/** Client IA du compte : le modèle choisi, avec un plafond de dépense vérifié avant chaque appel. */
export async function aiFor(supabase: SupabaseClient, scope?: AiScope): Promise<AiClient> {
  const { data, error } = await supabase.from("accounts").select("ai_model").limit(1).maybeSingle<{ ai_model: string | null }>();
  return meteredClient(aiClient(resolveModel(error ? null : data?.ai_model)), supabase, scope);
}

function meteredClient(inner: AiClient, supabase: SupabaseClient, scope?: AiScope): AiClient {
  return {
    model: inner.model,
    async complete(system, user, maxTokens = 2000) {
      const call = await guardTextCall(supabase, inner.model.id, inner.model.providerId, system.length + user.length, maxTokens, scope);
      const text = await inner.complete(system, user, maxTokens);
      await call.finish(text);
      return text;
    },
    async completeJson<T>(system: string, user: string, schema: JsonSchema, maxTokens = 8000) {
      const call = await guardTextCall(supabase, inner.model.id, inner.model.providerId, system.length + user.length, maxTokens, scope);
      const value = await inner.completeJson<T>(system, user, schema, maxTokens);
      await call.finish(JSON.stringify(value));
      return value;
    },
    async stream(system, user, maxTokens, onText) {
      const call = await guardTextCall(supabase, inner.model.id, inner.model.providerId, system.length + user.length, maxTokens, scope);
      const result = await inner.stream(system, user, maxTokens, onText);
      await call.finish(result.text);
      return result;
    },
  };
}

export function aiClient(model: AiModel): AiClient {
  if (model.providerId === "demo") {
    if (!demoEnabled()) throw new Error("AI_DEMO_MODE désactivé sur ce serveur.");
    return demoClient(model);
  }
  const provider = PROVIDERS.find((p) => p.id === model.providerId);
  if (!provider) throw new Error(`Fournisseur IA inconnu : ${model.providerId}`);
  return provider.protocol === "anthropic" ? anthropicClient(model) : openAiClient(provider, model);
}

function requireKey(name: string): string {
  const key = process.env[name]?.trim();
  if (!key) throw new Error(`${name} manquante dans .env.local`);
  return key;
}

function anthropicClient(model: AiModel): AiClient {
  const sdk = new Anthropic({ apiKey: requireKey("ANTHROPIC_API_KEY") });
  const textOf = (blocks: Anthropic.ContentBlock[]) =>
    blocks.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("");

  return {
    model,
    async complete(system, user, maxTokens = 2000) {
      const res = await sdk.messages.create({ model: model.id, max_tokens: maxTokens, system, messages: [{ role: "user", content: user }] });
      return textOf(res.content);
    },
    async completeJson<T>(system: string, user: string, schema: JsonSchema, maxTokens = 8000) {
      const res = await sdk.messages.create({
        model: model.id,
        max_tokens: maxTokens,
        system: `${system}${JSON_INSTRUCTION}`,
        messages: [{ role: "user", content: stripJsonHint(user) }],
        tools: [{ name: JSON_TOOL, description: "Renvoie la réponse structurée.", input_schema: schema as Anthropic.Tool.InputSchema }],
      });
      const block = res.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
      if (block && res.stop_reason !== "max_tokens") return block.input as T;
      if (!block && res.stop_reason !== "max_tokens") {
        const text = textOf(res.content);
        if (text) return parseJson<T>(text);
      }
      throw new Error(`Réponse IA incomplète (${res.stop_reason}), réessayez`);
    },
    async stream(system, user, maxTokens, onText) {
      const run = sdk.messages.stream({ model: model.id, max_tokens: maxTokens, system, messages: [{ role: "user", content: user }] });
      if (onText) run.on("text", onText);
      const final = await run.finalMessage();
      return { text: textOf(final.content), truncated: final.stop_reason === "max_tokens" };
    },
  };
}

type ChatMessage = { role: "system" | "user"; content: string };
type ChatChoice = {
  message?: { content?: string | null; tool_calls?: { function: { arguments: string } }[] };
  delta?: { content?: string | null };
  finish_reason?: string | null;
};
type ChatResponse = { choices?: ChatChoice[] };

function openAiClient(provider: ProviderDef, model: AiModel): AiClient {
  const base = provider.baseURL()?.replace(/\/+$/, "");
  if (!base) throw new Error(`${provider.label} : adresse de l'API non configurée.`);
  const key = provider.id === "compatible" ? process.env[provider.keyEnv]?.trim() : requireKey(provider.keyEnv);
  const headers: Record<string, string> = { "Content-Type": "application/json", ...(key ? { Authorization: `Bearer ${key}` } : {}) };

  async function send(body: Record<string, unknown>, timeoutMs?: number) {
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({ model: model.id, ...body }),
      signal: timeoutMs ? AbortSignal.timeout(timeoutMs) : undefined,
    });
    if (!res.ok) {
      const detail = (await res.text().catch(() => "")).slice(0, 200);
      throw new Error(`${provider.label} a refusé la requête (HTTP ${res.status})${detail ? `: ${detail}` : ""}`);
    }
    return (await res.json()) as ChatResponse;
  }

  return {
    model,
    async complete(system, user, maxTokens = 2000) {
      const data = await send({ max_tokens: maxTokens, messages: messagesOf(system, user) }, REQUEST_TIMEOUT_MS);
      return data.choices?.[0]?.message?.content ?? "";
    },
    async completeJson<T>(system: string, user: string, schema: JsonSchema, maxTokens = 8000) {
      const data = await send({
        max_tokens: maxTokens,
        messages: messagesOf(`${system}${JSON_INSTRUCTION}`, stripJsonHint(user)),
        tools: [{ type: "function", function: { name: JSON_TOOL, description: "Renvoie la réponse structurée.", parameters: schema } }],
        tool_choice: "required",
      }, REQUEST_TIMEOUT_MS);
      const choice = data.choices?.[0];
      if (choice?.finish_reason === "length") throw new Error("Réponse IA incomplète (length), réessayez");
      const call = choice?.message?.tool_calls?.[0];
      if (call) return JSON.parse(call.function.arguments) as T;
      const text = choice?.message?.content ?? "";
      if (!text) throw new Error(`Réponse IA incomplète (${choice?.finish_reason ?? "vide"}), réessayez`);
      return parseJson<T>(text);
    },
    async stream(system, user, maxTokens, onText) {
      const res = await fetch(`${base}/chat/completions`, {
        method: "POST",
        headers,
        body: JSON.stringify({ model: model.id, max_tokens: maxTokens, stream: true, messages: messagesOf(system, user) }),
      });
      if (!res.ok || !res.body) throw new Error(`${provider.label} a refusé la requête (HTTP ${res.status})`);

      let text = "";
      let finish: string | null = null;
      const handle = (line: string) => {
        if (!line.startsWith("data:")) return;
        const payload = line.slice(5).trim();
        if (!payload || payload === "[DONE]") return;
        const choice = (JSON.parse(payload) as ChatResponse).choices?.[0];
        const delta = choice?.delta?.content;
        if (delta) { text += delta; onText?.(delta); }
        if (choice?.finish_reason) finish = choice.finish_reason;
      };

      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        lines.forEach(handle);
      }
      handle(buffer);
      return { text, truncated: finish === "length" };
    },
  };
}

function messagesOf(system: string, user: string): ChatMessage[] {
  return [{ role: "system", content: system }, { role: "user", content: user }];
}

/** Les prompts historiques rappellent le format attendu ; l'outil impose déjà le format, la consigne est retirée. */
function stripJsonHint(user: string): string {
  return user.replace(/Réponds uniquement avec ce JSON[\s\S]*$/, "").trim();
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
