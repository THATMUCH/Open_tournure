import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { aiClient, availableModels, defaultModel, resolveModel, type AiModel } from "../lib/ai";

const KEYS = ["ANTHROPIC_API_KEY", "OPENAI_API_KEY", "GOOGLE_AI_API_KEY", "MISTRAL_API_KEY", "OPENAI_COMPATIBLE_API_KEY", "OPENAI_COMPATIBLE_BASE_URL", "OPENAI_COMPATIBLE_MODELS", "AI_DEFAULT_MODEL", "ANTHROPIC_MODEL", "OPENAI_MODELS", "AI_DEMO_MODE"];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

beforeEach(() => {
  for (const k of KEYS) vi.stubEnv(k, "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("modèles disponibles", () => {
  it("aucun modèle sans clé, et le modèle par défaut le signale", () => {
    expect(availableModels()).toEqual([]);
    expect(() => defaultModel()).toThrow(/Aucun modèle IA configuré/);
  });

  it("n'expose que les modèles des fournisseurs configurés", () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test");
    expect(availableModels().map((m) => m.id)).toEqual(["gpt-4.1", "gpt-4.1-mini"]);
    expect(availableModels().every((m) => m.providerId === "openai")).toBe(true);
  });

  it("utilise la liste de modèles fournie par le serveur", () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test");
    vi.stubEnv("OPENAI_MODELS", " gpt-5-mini , gpt-5 ");
    expect(availableModels().map((m) => m.id)).toEqual(["gpt-5-mini", "gpt-5"]);
  });

  it("accepte un endpoint compatible OpenAI (Ollama, OpenRouter…) avec sa liste de modèles", () => {
    vi.stubEnv("OPENAI_COMPATIBLE_BASE_URL", "http://localhost:11434/v1");
    vi.stubEnv("OPENAI_COMPATIBLE_MODELS", "llama3.2");
    expect(availableModels()).toEqual([{ id: "llama3.2", providerId: "compatible", providerLabel: "Endpoint compatible OpenAI" }]);
  });

  it("n'accepte pas un endpoint compatible sans liste de modèles", () => {
    vi.stubEnv("OPENAI_COMPATIBLE_BASE_URL", "http://localhost:11434/v1");
    expect(availableModels()).toEqual([]);
  });
});

describe("choix du modèle", () => {
  beforeEach(() => {
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-ant-test");
    vi.stubEnv("OPENAI_API_KEY", "sk-test");
  });

  it("prend le modèle par défaut du serveur quand le compte n'a pas choisi", () => {
    vi.stubEnv("ANTHROPIC_MODEL", "claude-opus-5-5");
    expect(resolveModel(null).id).toBe("claude-opus-5-5");
    expect(resolveModel(undefined).id).toBe("claude-opus-5-5");
  });

  it("respecte le choix du compte quand le modèle est disponible", () => {
    expect(resolveModel("gpt-4.1-mini")).toMatchObject({ id: "gpt-4.1-mini", providerId: "openai" });
  });

  it("revient au modèle par défaut si le choix n'est plus disponible", () => {
    expect(resolveModel("mistral-large-latest").id).toBe("claude-sonnet-5-5");
  });

  it("AI_DEFAULT_MODEL prime sur ANTHROPIC_MODEL", () => {
    vi.stubEnv("AI_DEFAULT_MODEL", "gpt-4.1");
    vi.stubEnv("ANTHROPIC_MODEL", "claude-opus-5-5");
    expect(defaultModel().id).toBe("gpt-4.1");
  });
});

describe("appels OpenAI compatibles", () => {
  const model: AiModel = { id: "gpt-4.1", providerId: "openai", providerLabel: "OpenAI" };

  beforeEach(() => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test");
  });

  it("envoie le texte au fournisseur choisi avec sa clé", async () => {
    const fetchMock = vi.fn(async () => json({ choices: [{ message: { content: "Bonjour" }, finish_reason: "stop" }] }));
    vi.stubGlobal("fetch", fetchMock);
    const out = await aiClient(model).complete("Système", "Question", 100);
    expect(out).toBe("Bonjour");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/chat/completions");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer sk-test");
    expect(JSON.parse(init.body as string)).toMatchObject({ model: "gpt-4.1", max_tokens: 100, messages: [{ role: "system", content: "Système" }, { role: "user", content: "Question" }] });
  });

  it("lit la réponse structurée dans l'appel d'outil", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({
      choices: [{ message: { content: null, tool_calls: [{ function: { arguments: '{"topics":["a"]}' } }] }, finish_reason: "tool_calls" }],
    })));
    const out = await aiClient(model).completeJson<{ topics: string[] }>("Système", "Question", { type: "object" });
    expect(out).toEqual({ topics: ["a"] });
  });

  it("signale une erreur du fournisseur sans exposer la clé", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("quota dépassé", { status: 429 })));
    await expect(aiClient(model).complete("S", "U")).rejects.toThrow("OpenAI a refusé la requête (HTTP 429): quota dépassé");
  });

  it("lit un flux SSE et signale une réponse coupée", async () => {
    const sse = [
      'data: {"choices":[{"delta":{"content":"Bon"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"jour"}}]}\n\n',
      'data: {"choices":[{"delta":{},"finish_reason":"length"}]}\n\n',
      "data: [DONE]\n\n",
    ].join("");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(sse, { status: 200 })));
    const seen: string[] = [];
    const out = await aiClient(model).stream("S", "U", 50, (d) => seen.push(d));
    expect(seen).toEqual(["Bon", "jour"]);
    expect(out).toEqual({ text: "Bonjour", truncated: true });
  });
});

describe("mode démo sans clé (AI_DEMO_MODE)", () => {
  it("est désactivé par défaut", () => {
    expect(availableModels()).toEqual([]);
    expect(() => aiClient({ id: "demo-local", providerId: "demo", providerLabel: "Mode démo (sans clé)" })).toThrow(/AI_DEMO_MODE/);
  });

  it("fournit un modèle démo pour plan, flux et profil lorsque AI_DEMO_MODE=1", async () => {
    vi.stubEnv("AI_DEMO_MODE", "1");
    expect(defaultModel()).toEqual({ id: "demo-local", providerId: "demo", providerLabel: "Mode démo (sans clé)" });

    const client = aiClient(defaultModel());
    const profileJson = await client.complete("Tu es brand", 'Propose un profil {"offers":[]}');
    expect(JSON.parse(profileJson)).toMatchObject({ address: "vous" });

    const plan = await client.completeJson<{ title: string; outline: { level: number; text: string }[] }>(
      "Tu es rédacteur",
      'Mot-clé principal : « café filtre »',
      { type: "object", properties: { title: {}, outline: {}, subtopics: {}, questions: {}, meta_title: {}, meta_description: {} } },
    );
    expect(plan.title).toContain("café filtre");
    expect(plan.outline.length).toBeGreaterThan(2);

    const seen: string[] = [];
    const streamed = await client.stream("Tu es rédacteur", 'Mot-clé principal : « café filtre »\n## Comprendre\n### Détails', 1000, (d) => seen.push(d));
    expect(seen.join("")).toBe(streamed.text);
    expect(streamed.text).toContain("café filtre");
    expect(streamed.truncated).toBe(false);
  });
});
