"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Close } from "@/components/atoms/icons";
import "./drawer.css";

/** Panneau latéral droit, avec fond cliquable. Échap le ferme et le focus revient à l'élément qui l'a ouvert. */
export function Drawer({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onCloseRef.current(); };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); opener?.focus?.(); };
  }, [open]);

  if (!open) return null;
  return (
    <div className="drawer-root">
      <div className="drawer-backdrop" onClick={onClose} aria-hidden />
      <aside className="drawer card" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="row justify-between items-start gap-sm drawer-header">
          <h2 id={titleId} className="fs-l drawer-title">{title}</h2>
          <button ref={closeRef} type="button" className="icon-btn" aria-label="Fermer" onClick={onClose}><Close /></button>
        </header>
        <div className="stack gap-m drawer-body">{children}</div>
      </aside>
    </div>
  );
}
