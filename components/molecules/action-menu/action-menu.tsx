"use client";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Down, More } from "../../atoms/icons";
import "./action-menu.css";

export type ActionItem = {
  label: string;
  /** Lien interne (navigation), lien externe (`external`) ou téléchargement (`download`). */
  href?: string;
  external?: boolean;
  download?: boolean;
  onSelect?: () => void;
  disabled?: boolean;
  danger?: boolean;
  /** Trait de séparation au-dessus de l'entrée. */
  separated?: boolean;
};

const MENU_HEIGHT_GUESS = 320;

/** Menu « ⋯ » d'actions. Il est placé en position fixe pour ne pas être coupé par un tableau défilant. */
export function ActionMenu({ label, items, triggerText }: { label: string; items: ActionItem[]; /** Texte du bouton : sans lui, le menu s'ouvre avec une icône « ⋯ ». */ triggerText?: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();
  const close = useCallback(() => setOpen(false), []);

  // Le menu est rendu hors de la page (portail) : fermeture au clic à l'extérieur du bouton comme du menu, et avec Échap
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!box.current?.contains(t) && !menu.current?.contains(t)) close();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { close(); button.current?.focus(); } };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onClick); document.removeEventListener("keydown", onKey); };
  }, [open, close]);

  const toggle = () => setOpen((o) => !o);

  // Position fixe sous (ou au-dessus de) la touche, passée à la feuille de style par variables CSS
  useLayoutEffect(() => {
    const el = menu.current, trigger = button.current;
    if (!open || !el || !trigger) return;
    const r = trigger.getBoundingClientRect();
    const up = r.bottom + Math.min(el.offsetHeight, MENU_HEIGHT_GUESS) > window.innerHeight && r.top > el.offsetHeight;
    el.style.setProperty("--menu-right", `${Math.max(0, window.innerWidth - r.right)}px`);
    el.style.setProperty("--menu-top", up ? "auto" : `${r.bottom + 4}px`);
    el.style.setProperty("--menu-bottom", up ? `${window.innerHeight - r.top + 4}px` : "auto");
  }, [open]);

  // Le menu suit le défilement mal : on le ferme plutôt que de le laisser flotter
  useEffect(() => {
    if (!open) return;
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    menu.current?.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')?.focus({ preventScroll: true });
    return () => { window.removeEventListener("scroll", close, true); window.removeEventListener("resize", close); };
  }, [open, close]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Home" && e.key !== "End") return;
    const entries = [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])') ?? [])];
    if (!entries.length) return;
    e.preventDefault();
    const at = entries.indexOf(document.activeElement as HTMLElement);
    const next = e.key === "Home" ? 0 : e.key === "End" ? entries.length - 1 : (at + (e.key === "ArrowDown" ? 1 : -1) + entries.length) % entries.length;
    entries[next].focus();
  }

  return (
    <span ref={box} className="action-menu">
      {triggerText ? (
        <button ref={button} type="button" className="btn btn-secondary btn-sm" aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} onClick={toggle}>{triggerText}<Down size={14} /></button>
      ) : (
        <button ref={button} type="button" className="icon-btn" aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} aria-label={label} onClick={toggle}><More /></button>
      )}
      {open && createPortal(
        <div ref={menu} id={id} role="menu" aria-label={label} className="card action-menu-list" onKeyDown={onKeyDown}>
          {items.map((it, n) => {
            const cls = `action-menu-item${it.danger ? " is-danger" : ""}${it.separated && n > 0 ? " is-separated" : ""}`;
            const shared = { role: "menuitem", className: cls, "aria-disabled": it.disabled || undefined } as const;
            if (it.href && !it.disabled) {
              if (it.external || it.download) return <a key={it.label} {...shared} href={it.href} {...(it.external ? { target: "_blank", rel: "noreferrer" } : {})} onClick={close}>{it.label}</a>;
              return <Link key={it.label} {...shared} href={it.href} onClick={close}>{it.label}</Link>;
            }
            return <button key={it.label} type="button" {...shared} disabled={it.disabled} onClick={() => { close(); it.onSelect?.(); }}>{it.label}</button>;
          })}
        </div>,
        document.body,
      )}
    </span>
  );
}
