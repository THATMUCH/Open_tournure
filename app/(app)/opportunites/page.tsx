import Link from "next/link";
import { quotaLimitOf } from "@/lib/credits";
import { createClient } from "@/lib/supabase/server";
import { analysesLeftOf, getActiveProfile, getSession } from "@/lib/session";
import type { KeywordOpportunity } from "@/lib/types";
import { Opportunities } from "./opportunities";

export const metadata = { title: "Opportunités" };

export default async function OpportunitesPage() {
  const site = await getActiveProfile();
  if (!site) {
    return (
      <div className="card empty">
        <h1 className="fs-xl">Il faut d’abord un site.</h1>
        <p className="muted">Les opportunités se cherchent à partir de votre marque, de ses offres et de ses concurrents.</p>
        <Link className="btn btn-primary" href="/sites/nouveau">Ajouter un site</Link>
      </div>
    );
  }
  const supabase = await createClient();
  const [{ data: opportunities, error }, { account }] = await Promise.all([
    supabase.from("keyword_opportunities").select("*").eq("profile_id", site.id).neq("status", "ecarte").order("created_at", { ascending: false }).returns<KeywordOpportunity[]>(),
    getSession(),
  ]);
  const analysesTotal = quotaLimitOf("analysis");
  const analysesLeft = analysesLeftOf(account);
  return (
    <Opportunities
      key={site.id}
      initial={opportunities ?? []}
      missingTable={!!error}
      analysesLeft={analysesLeft}
      analysesTotal={analysesTotal}
      competitorsByProfile={{ [site.id]: site.competitors ?? [] }}
    />
  );
}
