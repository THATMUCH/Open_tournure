"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PlanId } from "@/lib/plans";

async function go(url: string, body?: unknown): Promise<string> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !data.url) throw new Error(data.error ?? "Une erreur est survenue, réessayez dans un instant.");
  return data.url;
}

function useRedirect() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (url: string, body?: unknown) => {
    setBusy(true); setError("");
    try { window.location.assign(await go(url, body)); }
    catch (e) { setError(e instanceof Error ? e.message : "Erreur"); setBusy(false); }
  };
  return { busy, error, run };
}

/** Bouton de souscription ou de changement de forfait. */
export function ChoosePlan({ plan, label, disabled, hint, confirm }: { plan: PlanId; label: string; disabled?: boolean; hint?: string; confirm?: string }) {
  const { busy, error, run } = useRedirect();
  return (
    <div className="stack gap-xxs mt-auto">
      <button type="button" className="btn btn-primary" disabled={busy || disabled} onClick={() => { if (!confirm || window.confirm(confirm)) run("/api/abonnement/checkout", { plan }); }}>
        {busy ? "Redirection…" : label}
      </button>
      {error ? <span className="hint text-error" role="alert">{error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

/** Ouvre le portail Stripe : moyen de paiement, factures, résiliation. */
export function ManageSubscription() {
  const { busy, error, run } = useRedirect();
  return (
    <div className="stack gap-xxs">
      <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => run("/api/abonnement/portail")}>
        {busy ? "Redirection…" : "Gérer mon abonnement et mes factures"}
      </button>
      {error && <span className="hint text-error" role="alert">{error}</span>}
    </div>
  );
}

async function post(url: string): Promise<void> {
  const res = await fetch(url, { method: "POST" });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(data.error ?? "Une erreur est survenue, réessayez dans un instant.");
}

/** Résilie en fin de période ou réactive : met l'abonnement à jour chez Stripe, puis rafraîchit la page. */
export function CancelToggle({ cancelling, endLabel }: { cancelling: boolean; endLabel?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async () => {
    if (!cancelling && !window.confirm(`Résilier votre abonnement ? Il restera actif jusqu’au ${endLabel ?? "terme de la période payée"}, puis votre compte n’aura plus de forfait.`)) return;
    setBusy(true); setError("");
    try {
      await post(cancelling ? "/api/abonnement/reactiver" : "/api/abonnement/resilier");
      router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Erreur"); }
    setBusy(false);
  };
  return (
    <div className="stack gap-xxs">
      <button type="button" className={cancelling ? "btn btn-primary" : "btn btn-secondary"} disabled={busy} onClick={run}>
        {busy ? "Mise à jour…" : cancelling ? "Réactiver mon abonnement" : "Résilier mon abonnement"}
      </button>
      {error && <span className="hint text-error" role="alert">{error}</span>}
    </div>
  );
}
