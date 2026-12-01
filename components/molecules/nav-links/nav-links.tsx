"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Account, Articles, Connections, Dashboard, Opportunities, SiteSettings, Sites, Subscription, Team } from "../../atoms/icons";
import { useSession } from "@/lib/stores/session-store";
import "./nav-links.css";

/** Settings opened from the gear, next to the account. Labels are translated in the component that renders them. */
export const REGLAGES = [
  { href: "/compte", labelKey: "account", icon: <Account /> },
  { href: "/abonnement", labelKey: "subscription", icon: <Subscription /> },
];

export const isActive = (path: string, href: string) => {
  // « Mes sites » ne s'allume pas sur la fiche d'un site (c'est « Paramètres du site ») 
  if (href === "/sites") return path === "/sites" || path === "/sites/nouveau";
  // « Contenu » reste allumé sur un article et sur l'assistant de rédaction
  if (href === "/contenu") return path === href || path.startsWith("/articles/");
  return path === href || path.startsWith(href + "/");
};

export function NavLinks() {
  const path = usePathname();
  const t = useTranslations("Nav");
  const activeId = useSession((s) => s.activeProfileId);
  const produire = [
    { href: "/tableau-de-bord", label: t("dashboard"), icon: <Dashboard /> },
    { href: "/contenu", label: t("content"), icon: <Articles /> },
    { href: "/opportunites", label: t("opportunities"), icon: <Opportunities /> },
  ];
  const section = (title: string, links: { href: string; label: string; icon: ReactNode }[]) => (
    <div className="nav-group">
      <span className="nav-title" aria-hidden>{title}</span>
      {links.map((l) => <Link key={l.href} href={l.href} aria-current={isActive(path, l.href) ? "page" : undefined}>{l.icon}{l.label}</Link>)}
    </div>
  );
  return (
    <nav className="nav" aria-label={t("label")}>
      {section(t("produce"), produire)}
      {section(t("thisSite"), [
        { href: "/connexions", label: t("connections"), icon: <Connections /> },
        ...(activeId ? [{ href: `/sites/${activeId}`, label: t("siteSettings"), icon: <SiteSettings /> }] : []),
      ])}
      {section(t("organization"), [{ href: "/equipe", label: t("team"), icon: <Team /> }, { href: "/sites", label: t("sites"), icon: <Sites /> }])}
    </nav>
  );
}
