import Link from "next/link";
import { AddSiteButton } from "../../molecules/add-site-button";
import { NavLinks } from "../../molecules/nav-links";
import { SiteSwitcher } from "../site-switcher";
import { CreditsMeter, ProductionStatus, UserBadge } from "../../organisms/sidebar-account";
import "./sidebar.css";

export function Sidebar() {
  return (
    <aside className="sidebar" aria-label="Navigation principale">
      <Link href="/tableau-de-bord" className="logo" aria-label="Tournure, accueil">
        <span className="logo-mark" aria-hidden>T</span>
        <span className="logo-text">Tournure</span>
      </Link>
      <SiteSwitcher />
      <AddSiteButton />
      <NavLinks />
      <div className="stack mt-auto gap-s">
        <ProductionStatus />
        <CreditsMeter />
        <UserBadge />
      </div>
    </aside>
  );
}
