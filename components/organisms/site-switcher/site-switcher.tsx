"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronsUpDown } from "../../atoms/icons";
import { SiteMark } from "../../atoms/site-mark";
import { preferredCms } from "@/lib/types";
import { useSession } from "@/lib/stores/session-store";
import { useDismiss } from "@/lib/use-dismiss";
import { useSwitchSite } from "@/lib/use-switch-site";
import "./site-switcher.css";

const CMS_LABEL = { wordpress: "WordPress", sanity: "Sanity", ghost: "Ghost", webhook: "Webhook", webflow: "Webflow", shopify: "Shopify", wix: "Wix" } as const;

/** Choix du site sur lequel on travaille : toute l'application suit ce site. */
export function SiteSwitcher() {
  const sites = useSession((s) => s.profiles);
  const activeId = useSession((s) => s.activeProfileId);
  const cms = useSession((s) => s.cms);
  const switchSite = useSwitchSite();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const active = sites.find((s) => s.id === activeId);

  useEffect(() => setOpen(false), [path]);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, box, button);

  if (!active) return null;
  const subtitle = (id: string, url: string | null) => {
    const kind = preferredCms(cms[id]);
    return kind ? CMS_LABEL[kind] : url?.replace(/^https?:\/\//, "").replace(/\/$/, "") || "Aucune publication connectée";
  };

  return (
    <div ref={box} className="site-switcher">
      <button ref={button} type="button" className="site-switcher-trigger" aria-haspopup="menu" aria-expanded={open} aria-label={`Site actif : ${active.name}. Changer de site`} onClick={() => setOpen((o) => !o)}>
        <SiteMark key={active.id} profileId={active.id} name={active.name} siteUrl={active.site_url} />
        <span className="stack grow site-switcher-identity">
          <span className="fw-bold truncate">{active.name}</span>
          <span className="hint truncate">{subtitle(active.id, active.site_url)}</span>
        </span>
        <ChevronsUpDown size={18} />
      </button>
      {open && (
        <div role="menu" aria-label="Sites" className="card stack gap-xxs site-switcher-menu">
          <span className="nav-title site-switcher-menu-title">Mes sites</span>
          {sites.map((s) => (
            <button key={s.id} type="button" role="menuitemradio" aria-checked={s.id === activeId} className="site-switcher-option" onClick={() => { setOpen(false); if (s.id !== activeId) switchSite(s.id); }}>
              <span className="stack grow site-switcher-identity">
                <span className="fw-bold truncate">{s.name}</span>
                <span className="hint truncate">{subtitle(s.id, s.site_url)}</span>
              </span>
              {s.id === activeId && <Check size={16} />}
            </button>
          ))}
          <Link href="/sites" role="menuitem" className="site-switcher-manage">Gérer mes sites</Link>
        </div>
      )}
    </div>
  );
}
