"use client";
import { useState } from "react";

/**
 * Message qui reste affiché jusqu'à ce qu'on le ferme (contrairement à un bandeau qui disparaît seul) :
 * pour les erreurs et les réserves, que l'on doit pouvoir relire et copier.
 */
export function Notice({ kind, children, detail, onClose }: { kind: "error" | "warn" | "ok"; children: React.ReactNode; detail?: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(detail ?? ""); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* presse-papiers indisponible */ }
  }
  return (
    <div className={`alert ${kind === "error" ? "alert-error" : kind === "warn" ? "alert-warn" : "alert-info"} gap-xs`} role={kind === "error" ? "alert" : "status"}>
      <div className="gap-xxs stack">{children}</div>
      <div className="row gap-xs">
        {detail && <button type="button" className="btn btn-ghost btn-sm" onClick={copy}>{copied ? "Copié" : "Copier le détail"}</button>}
        <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>Fermer</button>
      </div>
    </div>
  );
}
