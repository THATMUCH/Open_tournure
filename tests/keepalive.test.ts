import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../lib/api";
import { keepAliveJson } from "../lib/keepalive";

describe("keepAliveJson", () => {
  it("renvoie le résultat en JSON, lisible avec res.json()", async () => {
    const res = keepAliveJson(async () => ({ title: "Plan", outline: [1, 2] }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ title: "Plan", outline: [1, 2] });
  });

  it("envoie un signal pendant un travail long avant le JSON", async () => {
    vi.useFakeTimers();
    const res = keepAliveJson(() => new Promise((r) => setTimeout(() => r({ ok: true }), 9000)));
    const textPromise = res.text();
    await vi.advanceTimersByTimeAsync(9500);
    const text = await textPromise;
    vi.useRealTimers();
    expect(text.startsWith("  ")).toBe(true);
    expect(JSON.parse(text)).toEqual({ ok: true });
  });

  it("transmet le message d'une ApiError et masque les autres erreurs", async () => {
    expect(await keepAliveJson(async () => { throw new ApiError(502, "Plan impossible"); }).json()).toEqual({ error: "Plan impossible" });
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const out = await keepAliveJson(async () => { throw new Error("secret technique"); }).json();
    spy.mockRestore();
    expect(out.error).not.toContain("secret");
  });
});
