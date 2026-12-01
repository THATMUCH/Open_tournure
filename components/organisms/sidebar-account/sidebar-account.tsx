"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Gear, SignOut } from "../../atoms/icons";
import { REGLAGES, isActive } from "../../molecules/nav-links";
import { useDismiss } from "@/lib/use-dismiss";
import { useProductionStore } from "@/lib/stores/production-store";
import { ownDisplayName } from "@/lib/session-name";
import { selectAnalysesLeft, selectCreditsLeft, selectImagesLeft, useSession } from "@/lib/stores/session-store";
import "./sidebar-account.css";
import { ProgressBar } from "../../atoms/progress-bar";

/** Usage et quotas optionnels du mois en cours : articles, images, analyses. */
export function CreditsMeter() {
  const articlesLeft = useSession(selectCreditsLeft);
  const imagesLeft = useSession(selectImagesLeft);
  const analysesLeft = useSession(selectAnalysesLeft);
  const account = useSession((s) => s.account);
  const limits = useSession((s) => s.limits);
  const currentPeriod = `${new Date().toISOString().slice(0, 7)}-01`;
  const stale = Boolean(account?.period_start && account.period_start < currentPeriod);
  const used = {
    articles: stale ? 0 : (account?.credits_used ?? 0),
    images: stale ? 0 : (account?.images_used ?? 0),
    analyses: stale ? 0 : (account?.analyses_used ?? 0),
  };
  const rows = [
    { label: "Articles", left: articlesLeft, total: limits.articles, count: used.articles },
    { label: "Images", left: imagesLeft, total: limits.images, count: used.images },
    { label: "Analyses", left: analysesLeft, total: limits.analyses, count: used.analyses },
  ];
  const hasAnyLimit = rows.some((r) => r.total !== null);
  return (
    <div className="card stack gap-xs no-shadow sidebar-account-card" aria-label="Activité de ce mois-ci">
      <div className="row justify-between items-center gap-xs">
        <span className="nav-title sidebar-account-title-flush">Ce mois-ci</span>
        {!hasAnyLimit && <span className="badge badge-ok">Illimité</span>}
      </div>
      {rows.map((r) => (
        <span key={r.label} className="stack gap-xxs">
          <span className="row justify-between fs-xs">
            <strong>{r.label}</strong>
            {r.total !== null && r.left !== null ? (
              <span className="muted">{r.left} restant{r.left > 1 ? "s" : ""} sur {r.total}</span>
            ) : (
              <span className="muted">{r.count}</span>
            )}
          </span>
          {r.total !== null && r.left !== null && <ProgressBar value={r.total ? (r.left / r.total) * 100 : 0} />}
        </span>
      ))}
    </div>
  );
}

/** Compte de l'utilisateur, avec la roue crantée qui ouvre les réglages et la déconnexion. */
export function UserBadge() {
  const t = useTranslations("nav");
  const name = useSession((s) => ownDisplayName(s.account, s.user) || s.user?.email.split("@")[0] || "");
  const email = useSession((s) => s.user?.email ?? "");
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const inSettings = REGLAGES.some((l) => isActive(path, l.href));

  // Se referme au changement de page, à un clic à l'extérieur et avec Échap
  useEffect(() => setOpen(false), [path]);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, box, button);

  return (
    <div ref={box} className="row gap-xs sidebar-account-account">
      {open && (
        <div role="menu" aria-label={t("settings")} className="card stack gap-xxs sidebar-account-menu">
          <span className="nav-title sidebar-account-menu-title">{t("settings")}</span>
          {REGLAGES.map((l) => (
            <Link key={l.href} href={l.href} role="menuitem" aria-current={isActive(path, l.href) ? "page" : undefined} className="sidebar-account-link">
              {l.icon}{t(l.key)}
            </Link>
          ))}
          <form className="mt-xxs sidebar-account-menu-footer" action="/auth/deconnexion" method="post">
            <button className="items-center sidebar-account-menu-item" role="menuitem">
              <SignOut />{t("signOut")}
            </button>
          </form>
        </div>
      )}
      <span className="items-center justify-center fw-bold fs-xs flex-none sidebar-account-avatar" aria-hidden>
        {name.slice(0, 2).toUpperCase()}
      </span>
      <span className="stack grow sidebar-account-identity">
        <span className="fs-s fw-bold truncate">{name}</span>
        <span className="hint nowrap truncate" title={email}>{email}</span>
      </span>
      <button ref={button} type="button" aria-label="Réglages" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={`sidebar-account-gear${open || inSettings ? " is-active" : ""}`}>
        <Gear size={20} />
      </button>
    </div>
  );
}

/** Avancement de la rédaction en lot, visible depuis n'importe quelle page. */
export function ProductionStatus() {
  const running = useProductionStore((s) => s.running);
  const { done, total } = useProductionStore((s) => s.progress);
  if (!running) return null;
  return (
    <Link href="/contenu" className="card stack gap-xxs no-shadow sidebar-account-card" role="status">
      <span className="row justify-between fs-xs">
        <strong>Rédaction en cours</strong><span className="muted">{Math.min(done + 1, total)}/{total}</span>
      </span>
      <ProgressBar value={total ? (done / total) * 100 : 0} />
    </Link>
  );
}
