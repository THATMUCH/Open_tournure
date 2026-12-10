import { create } from "zustand";
import type { ContentType } from "../content-types";
import type { ContentLanguage } from "../content-language";
import type { Fact } from "../facts";
import { sourcesSection } from "../facts";
import { briefPromptBlock, type SerpBrief } from "../serp";
import type { Intent, OutlineItem } from "../types";

export type Row = OutlineItem & { id: number };
type Plan = { title: string; outline: OutlineItem[]; subtopics: string[]; questions: string[]; meta_title: string; meta_description: string };

let uid = 0;
export const nextRowId = () => ++uid;
const withIds = (o: OutlineItem[]): Row[] => o.map((x) => ({ ...x, id: ++uid }));

type Draft = {
  step: 1 | 2 | 3;
  keyword: string;
  length: number;
  intent: Intent;
  busy: boolean;
  error: string;
  title: string;
  rows: Row[];
  subtopics: string[];
  questions: string[];
  meta: { title: string; description: string };
  content: string;
  streaming: boolean;
  articleId: string | null;
  serp: SerpBrief | null;
  facts: Fact[];
  citation: "inline" | "section";
  geo: boolean;
  contentType: ContentType;
};

type Context = { profileId: string };

type GeneratorState = Draft & {
  patch: (fields: Partial<Draft>) => void;
  updateRows: (fn: (rows: Row[]) => Row[]) => void;
  /** Repart d'un brouillon vierge ; arrête une rédaction en cours. */
  reset: (fields?: Partial<Draft>) => void;
  proposePlan: (ctx: Context) => Promise<void>;
  write: (ctx: Context & { language: ContentLanguage; onCreditsLeft: (left: number | null) => void; onFinish: () => void }) => Promise<void>;
  abort: () => void;
};

const blank = (): Draft => ({
  step: 1, keyword: "", length: 1500, intent: "informer", busy: false, error: "", title: "", rows: [], subtopics: [], questions: [],
  meta: { title: "", description: "" }, content: "", streaming: false, articleId: null, serp: null, facts: [], citation: "section", geo: false, contentType: "blog",
});

let controller: AbortController | null = null;

/**
 * Brouillon de l'assistant de rédaction. Le flux de l'article est lu ici, pas dans la page :
 * changer d'écran ne coupe pas la rédaction, et on retrouve le brouillon au retour.
 */
export const useGeneratorStore = create<GeneratorState>()((set, get) => ({
  ...blank(),
  patch: (fields) => set(fields),
  updateRows: (fn) => set((s) => ({ rows: fn(s.rows) })),
  abort: () => controller?.abort(),
  reset: (fields) => { controller?.abort(); set({ ...blank(), ...fields }); },

  proposePlan: async ({ profileId }) => {
    const { keyword, intent, length } = get();
    set({ busy: true, error: "" });
    try {
      const res = await fetch("/api/articles/plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile_id: profileId, keyword, intent, length, brief: briefPromptBlock(get().serp) || undefined }) });
      const data = (await res.json().catch(() => ({ error: `Le serveur n'a pas répondu à temps (HTTP ${res.status}), réessayez.` }))) as Plan & { error?: string };
      if (!res.ok || data.error) throw new Error(data.error ?? "Plan impossible");
      set({
        title: data.title, rows: withIds(data.outline), subtopics: data.subtopics ?? [], questions: data.questions ?? [],
        meta: { title: data.meta_title ?? "", description: data.meta_description ?? "" }, step: 2,
      });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : "Plan impossible" });
    } finally { set({ busy: false }); }
  },

  write: async ({ profileId, language, onCreditsLeft, onFinish }) => {
    const { keyword, intent, length, title, rows, meta, facts, citation, geo, contentType } = get();
    set({ error: "", content: "", streaming: true, step: 3 });
    controller = new AbortController();
    let acc = "";
    try {
      const res = await fetch("/api/articles/rediger", {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: controller.signal,
        body: JSON.stringify({ profile_id: profileId, keyword, intent, length, title, outline: rows.map(({ level, text }) => ({ level, text })), meta_title: meta.title, meta_description: meta.description, facts, citation, geo, content_type: contentType }),
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({ error: "Rédaction impossible" }));
        throw new Error(data.error);
      }
      set({ articleId: res.headers.get("X-Article-Id") });
      const rawLeft = res.headers.get("X-Credits-Left");
      if (rawLeft !== null) {
        const left = rawLeft.trim() === "" ? null : Number(rawLeft);
        if (left === null || Number.isFinite(left)) onCreditsLeft(left);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        set({ content: acc });
      }
      if (citation === "section") {
        acc += sourcesSection(facts, language);
        set({ content: acc });
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") set({ error: err instanceof Error ? err.message : "Rédaction interrompue" });
      if (!acc) set({ step: 2 });
    } finally {
      set({ streaming: false });
      onFinish();
    }
  },
}));
