"use client";

import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { createStore, useStore } from "zustand";
import type { SessionUser } from "../session";
import type { Account, CmsKind, ProfileSummary, WpTerms } from "../types";

type SessionData = { user: SessionUser | null; account: Account | null; profiles: ProfileSummary[]; cms: Record<string, CmsKind[]>; activeProfileId?: string | null };

type SessionState = {
  user: SessionUser | null;
  account: Account | null;
  profiles: ProfileSummary[];
  /** Site actif : choisi dans la barre latérale, mémorisé par cookie, relu par le serveur. */
  activeProfileId: string | null;
  /** Sites de publication connectés, par profil. */
  cms: Record<string, CmsKind[]>;
  /** Catégories et étiquettes WordPress déjà lues, par profil (évite de les relire à chaque article). */
  wpTerms: Record<string, WpTerms>;
  setWpTerms: (profileId: string, terms: WpTerms | null) => void;
  setActiveProfile: (id: string) => void;
  /** Ajoute ou met à jour un profil après une modification locale. */
  upsertProfile: (profile: ProfileSummary) => void;
  /** Remplace la session (données fraîches du serveur après un refresh). */
  hydrate: (data: SessionData) => void;
  /** Crédits restants annoncés par le serveur après une rédaction. */
  setCreditsLeft: (left: number) => void;
  /** Images et analyses restantes annoncées par le serveur. */
  setImagesLeft: (left: number) => void;
  setAnalysesLeft: (left: number) => void;
};

const createSessionStore = ({ user, account, profiles, cms, activeProfileId }: SessionData & { activeProfileId?: string | null }) =>
  createStore<SessionState>()((set) => ({
    user,
    account,
    profiles,
    cms,
    wpTerms: {},
    setWpTerms: (profileId, terms) =>
      set((s) => {
        const next = { ...s.wpTerms };
        if (terms) next[profileId] = terms; else delete next[profileId];
        return { wpTerms: next };
      }),
    activeProfileId: (activeProfileId && profiles.some((p) => p.id === activeProfileId) ? activeProfileId : profiles[0]?.id) ?? null,
    setActiveProfile: (id) => set((s) => (s.profiles.some((p) => p.id === id) ? { activeProfileId: id } : s)),
    upsertProfile: (profile) =>
      set((s) => ({ profiles: s.profiles.some((p) => p.id === profile.id) ? s.profiles.map((p) => (p.id === profile.id ? profile : p)) : [...s.profiles, profile] })),
    // Le site actif est celui que le serveur a résolu (cookie validé)
    hydrate: ({ user, account, profiles, cms, activeProfileId }) =>
      set((s) => {
        const wanted = activeProfileId ?? s.activeProfileId;
        return { user, account, profiles, cms, activeProfileId: profiles.some((p) => p.id === wanted) ? wanted : profiles[0]?.id ?? null };
      }),
    setCreditsLeft: (left) =>
      set((s) => (s.account ? { account: { ...s.account, credits_used: Math.max(0, s.account.monthly_credits - left) } } : s)),
    setImagesLeft: (left) =>
      set((s) => (s.account ? { account: { ...s.account, images_used: Math.max(0, (s.account.monthly_images ?? 0) - left) } } : s)),
    setAnalysesLeft: (left) =>
      set((s) => (s.account ? { account: { ...s.account, analyses_used: Math.max(0, (s.account.monthly_analyses ?? 0) - left) } } : s)),
  }));

type SessionStore = ReturnType<typeof createSessionStore>;
const SessionContext = createContext<SessionStore | null>(null);

/** Un store par arbre React (jamais un singleton de module : il serait partagé entre requêtes côté serveur). */
export function SessionProvider({ user, account, profiles, cms, activeProfileId, children }: SessionData & { children: ReactNode }) {
  const ref = useRef<SessionStore>(null);
  ref.current ??= createSessionStore({ user, account, profiles, cms, activeProfileId });
  const store = ref.current;

  // Le serveur renvoie de nouvelles données après router.refresh() : on les reporte dans le store
  useEffect(() => { store.getState().hydrate({ user, account, profiles, cms, activeProfileId }); }, [store, user, account, profiles, cms, activeProfileId]);

  return <SessionContext value={store}>{children}</SessionContext>;
}

export function useSession<T>(selector: (s: SessionState) => T): T {
  const store = useContext(SessionContext);
  if (!store) throw new Error("useSession doit être utilisé dans <SessionProvider>");
  return useStore(store, selector);
}

export const selectCreditsLeft = (s: SessionState) =>
  s.account ? Math.max(0, s.account.monthly_credits - s.account.credits_used) : 0;

export const selectImagesLeft = (s: SessionState) =>
  s.account ? Math.max(0, (s.account.monthly_images ?? 0) - (s.account.images_used ?? 0)) : 0;
export const selectAnalysesLeft = (s: SessionState) =>
  s.account ? Math.max(0, (s.account.monthly_analyses ?? 0) - (s.account.analyses_used ?? 0)) : 0;
