"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Account, Articles, Connections, Dashboard, Opportunities, SiteSettings, Sites, Subscription, Team } from "../../atoms/icons";
import { useSession } from "@/lib/stores/session-store";
import "./nav-links.css";

const PRODUIRE = [
  { href: "/tableau-de-bord", key: "dashboard", icon: <Dashboard /> },
  { href: "/contenu", key: "content", icon: <Articles /> },
  { href: "/opportunites", key: "opportunities", icon: <Opportunities /> },
] as const;

/** Settings opened from the gear, next to the account. */
export const REGLAGES = [
  { href: "/compte", key: "account", icon: <Account /> },
  { href: "/abonnement", key: "billing", icon: <Subscription /> },
] as const;

export const isActive = (path: string, href: string) => {
  // « Mes sites » ne s'allume pas sur la fiche d'un site (c'est « Paramètres du site ») 
  if (href === "/sites") return path === "/sites" || path === "/sites/nouveau";
  // « Contenu » reste allumé sur un article et sur l'assistant de rédaction
  if (href === "/contenu") return path === href || path.startsWith("/articles/");
  return path === href || path.startsWith(href + "/");
};

export function NavLinks() {
  const path = usePathname();
  const t = useTranslations("nav");
  const activeId = useSession((s) => s.activeProfileId);
  const section = (title: string, links: { href: string; key: string; icon: ReactNode }[]) => (
    <div className="nav-group">
      <span className="nav-title" aria-hidden>{title}</span>
      {links.map((l) => <Link key={l.href} href={l.href} aria-current={isActive(path, l.href) ? "page" : undefined}>{l.icon}{t(l.key)}</Link>)}
    </div>
  );
  return (
    <nav className="nav" aria-label={t("label")}>
      {section(t("produce"), [...PRODUIRE])}
      {section(t("thisSite"), [
        { href: "/connexions", key: "connections", icon: <Connections /> },
        ...(activeId ? [{ href: `/sites/${activeId}`, key: "siteSettings", icon: <SiteSettings /> }] : []),
      ])}
      {section(t("organisation"), [{ href: "/equipe", key: "team", icon: <Team /> }, { href: "/sites", key: "sites", icon: <Sites /> }])}
    </nav>
  );
}
