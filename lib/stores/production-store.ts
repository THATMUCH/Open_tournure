import { create } from "zustand";
import { useToastStore } from "./toast-store";
import type { StrategyTopic } from "../types";

type Patches = Record<string, Partial<StrategyTopic>>;

type ProductionState = {
  running: boolean;
  progress: { done: number; total: number };
  /** Erreur par sujet en échec. */
  errors: Record<string, string>;
  /** Changements de statut faits par la boucle ; la page les reporte dans sa liste de sujets. */
  patches: Patches;
  start: (queue: StrategyTopic[], onCreditsLeft: (left: number | null) => void) => Promise<void>;
  stop: () => void;
  /** Note une erreur sur un sujet (envoi vers le site, par exemple). */
  setTopicError: (id: string, message: string) => void;
  /** Oublie les changements une fois la page quittée (le serveur a l'état à jour). */
  reset: () => void;
};

let stopRequested = false;

type ProduceReply = { ok?: boolean; reason?: string; message?: string; articleId?: string; creditsLeft?: number | null; error?: string };

async function produce(topicId: string): Promise<ProduceReply> {
  const res = await fetch("/api/strategie/produire", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ topic_id: topicId }) });
  const raw = await res.text();
  const tail = raw.split("RESULT:")[1];
  if (tail) return JSON.parse(tail);
  try { return { ok: false, ...(JSON.parse(raw) as { error?: string }) }; } catch { return { ok: false, error: `Réponse interrompue par le serveur (HTTP ${res.status}).` }; }
}

/**
 * Production en lot des sujets validés. Le store vit hors de la page : changer d'écran
 * n'interrompt pas la boucle (fermer l'onglet, si).
 */
export const useProductionStore = create<ProductionState>()((set, get) => ({
  running: false,
  progress: { done: 0, total: 0 },
  errors: {},
  patches: {},
  stop: () => { stopRequested = true; },
  setTopicError: (id, message) => set((s) => ({ errors: { ...s.errors, [id]: message } })),
  reset: () => { if (!get().running) set({ patches: {}, errors: {}, progress: { done: 0, total: 0 } }); },
  start: async (queue, onCreditsLeft) => {
    if (get().running || !queue.length) return;
    stopRequested = false;
    set({ running: true, progress: { done: 0, total: queue.length }, errors: {}, patches: {} });
    const patch = (id: string, fields: Partial<StrategyTopic>) => set((s) => ({ patches: { ...s.patches, [id]: { ...s.patches[id], ...fields } } }));
    const fail = (id: string, message: string) => set((s) => ({ errors: { ...s.errors, [id]: message }, patches: { ...s.patches, [id]: { ...s.patches[id], status: "echec" } } }));
    let ok = 0, failed = 0, message = "";
    for (const t of queue) {
      if (stopRequested) break;
      patch(t.id, { status: "en_redaction" });
      try {
        const data = await produce(t.id);
        if (data.ok) {
          ok++; patch(t.id, { status: "pret", article_id: data.articleId }); onCreditsLeft(data.creditsLeft ?? null);
        } else if (data.reason === "no_credits") {
          patch(t.id, { status: "valide" }); message = data.message ?? ""; break;
        } else {
          failed++; message = data.message ?? data.error ?? "Production impossible"; fail(t.id, message);
        }
      } catch {
        failed++; message = "Connexion interrompue."; fail(t.id, message);
      }
      set((s) => ({ progress: { ...s.progress, done: s.progress.done + 1 } }));
    }
    set({ running: false });
    useToastStore.getState().notify(`${ok} article${ok > 1 ? "s" : ""} rédigé${ok > 1 ? "s" : ""}${failed ? `, ${failed} en échec` : ""}${message ? ` · ${message}` : ""}`);
  },
}));
