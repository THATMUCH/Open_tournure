"use client";
import { useEffect, useRef, useState } from "react";
import { toSummary } from "@/lib/profile-summary";
import { useSession } from "@/lib/stores/session-store";
import type { BrandProfile } from "@/lib/types";

/** État local d'un site avec enregistrement différé (700 ms) des champs modifiés. */
export function useProfileAutosave(initial: BrandProfile) {
  const [p, setP] = useState(initial);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">("saved");
  const dirty = useRef<Record<string, unknown>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const upsertProfile = useSession((s) => s.upsertProfile);
  const latest = useRef(initial);
  latest.current = p;

  async function flush() {
    const body = dirty.current;
    dirty.current = {};
    if (!Object.keys(body).length) return;
    const res = await fetch(`/api/profils/${latest.current.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    setSaveState(res.ok ? "saved" : "error");
    if (res.ok) upsertProfile(toSummary(latest.current));
  }

  function update<K extends keyof BrandProfile>(k: K, v: BrandProfile[K]) {
    setP((prev) => ({ ...prev, [k]: v }));
    dirty.current[k] = v;
    setSaveState("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 700);
  }

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  return { p, update, saveState };
}
