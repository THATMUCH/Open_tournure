"use client";

import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { createStore, useStore } from "zustand";
import type { QuotaLimits } from "../credits";
import type { SessionUser } from "../session";
import type { Account, CmsKind, ProfileSummary, WpTerms } from "../types";

const DEFAULT_LIMITS: QuotaLimits = { articles: null, images: null, analyses: null, sites: null };

type SessionData = {
  user: SessionUser | null;
  account: Account | null;
  limits?: QuotaLimits;
  profiles: ProfileSummary[];
  cms: Record<string, CmsKind[]>;
  activeProfileId?: string | null;
};

type SessionState = {
  user: SessionUser | null;
  account: Account | null;
  limits: QuotaLimits;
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
  /** Crédits restants annoncés par le serveur après une rédaction (null = illimité). */
  setCreditsLeft: (left: number | null) => void;
  /** Images et analyses restantes annoncées par le serveur (null = illimité). */
  setImagesLeft: (left: number | null) => void;
  setAnalysesLeft: (left: number | null) => void;
};

const usedForCurrentPeriod = (account: Account, field: "credits_used" | "images_used" | "analyses_used"): number => {
  const currentPeriod = `${new Date().toISOString().slice(0, 7)}-01`;
  if (account.period_start && account.period_start < currentPeriod) return 0;
  return account[field] ?? 0;
};

const createSessionStore = ({ user, account, limits = DEFAULT_LIMITS, profiles, cms, activeProfileId }: SessionData) =>
  createStore<SessionState>()((set) => ({
    user,
    account,
    limits,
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
    hydrate: ({ user, account, limits = DEFAULT_LIMITS, profiles, cms, activeProfileId }) =>
      set((s) => {
        const wanted = activeProfileId ?? s.activeProfileId;
        return { user, account, limits, profiles, cms, activeProfileId: profiles.some((p) => p.id === wanted) ? wanted : profiles[0]?.id ?? null };
      }),
    setCreditsLeft: (left) =>
      set((s) => {
        if (!s.account) return s;
        const nextUsed = left === null || s.limits.articles === null
          ? usedForCurrentPeriod(s.account, "credits_used") + 1
          : Math.max(0, s.limits.articles - left);
        return { account: { ...s.account, credits_used: nextUsed } };
      }),
    setImagesLeft: (left) =>
      set((s) => {
        if (!s.account) return s;
        const nextUsed = left === null || s.limits.images === null
          ? usedForCurrentPeriod(s.account, "images_used") + 1
          : Math.max(0, s.limits.images - left);
        return { account: { ...s.account, images_used: nextUsed } };
      }),
    setAnalysesLeft: (left) =>
      set((s) => {
        if (!s.account) return s;
        const nextUsed = left === null || s.limits.analyses === null
          ? usedForCurrentPeriod(s.account, "analyses_used") + 1
          : Math.max(0, s.limits.analyses - left);
        return { account: { ...s.account, analyses_used: nextUsed } };
      }),
  }));

type SessionStore = ReturnType<typeof createSessionStore>;
const SessionContext = createContext<SessionStore | null>(null);

/** Un store par arbre React (jamais un singleton de module : il serait partagé entre requêtes côté serveur). */
export function SessionProvider({ user, account, limits, profiles, cms, activeProfileId, children }: SessionData & { children: ReactNode }) {
  const ref = useRef<SessionStore>(null);
  ref.current ??= createSessionStore({ user, account, limits, profiles, cms, activeProfileId });
  const store = ref.current;

  useEffect(() => { store.getState().hydrate({ user, account, limits, profiles, cms, activeProfileId }); }, [store, user, account, limits, profiles, cms, activeProfileId]);

  return <SessionContext value={store}>{children}</SessionContext>;
}

export function useSession<T>(selector: (s: SessionState) => T): T {
  const store = useContext(SessionContext);
  if (!store) throw new Error("useSession doit être utilisé dans <SessionProvider>");
  return useStore(store, selector);
}

export const selectCreditsLeft = (s: SessionState): number | null => {
  if (s.limits.articles === null) return null;
  return s.account ? Math.max(0, s.limits.articles - usedForCurrentPeriod(s.account, "credits_used")) : 0;
};

export const selectImagesLeft = (s: SessionState): number | null => {
  if (s.limits.images === null) return null;
  return s.account ? Math.max(0, s.limits.images - usedForCurrentPeriod(s.account, "images_used")) : 0;
};

export const selectAnalysesLeft = (s: SessionState): number | null => {
  if (s.limits.analyses === null) return null;
  return s.account ? Math.max(0, s.limits.analyses - usedForCurrentPeriod(s.account, "analyses_used")) : 0;
};
