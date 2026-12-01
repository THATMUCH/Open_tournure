"use client";

import { useRouter } from "next/navigation";
import { writeActiveSiteCookie } from "./active-site";
import { useSession } from "./stores/session-store";

/** Change le site actif : store tout de suite, cookie, puis rafraîchissement des pages serveur (filtrées par site) ou navigation vers `to`. */
export function useSwitchSite() {
  const router = useRouter();
  const setActiveProfile = useSession((s) => s.setActiveProfile);
  return (id: string, to?: string) => {
    setActiveProfile(id);
    writeActiveSiteCookie(id);
    if (to) router.push(to); else router.refresh();
  };
}
