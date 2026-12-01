import { create } from "zustand";

type ToastState = {
  message: string | null;
  /** Change à chaque message : relance le minuteur même si le texte est identique. */
  seq: number;
  notify: (message: string) => void;
  dismiss: () => void;
};

/** Store global côté navigateur : n'est modifié que par des actions utilisateur, jamais pendant le rendu serveur. */
export const useToastStore = create<ToastState>()((set) => ({
  message: null,
  seq: 0,
  notify: (message) => set((s) => ({ message, seq: s.seq + 1 })),
  dismiss: () => set({ message: null }),
}));
