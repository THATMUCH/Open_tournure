import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getActiveProfile } from "@/lib/session";
import type { ArticleRow } from "@/lib/content";
import type { StrategyTopic } from "@/lib/types";
import { Content } from "./content";

export const metadata = { title: "Contenu" };

export default async function ContenuPage() {
  const site = await getActiveProfile();
  if (!site) {
    return (
      <div className="card empty">
        <h1 className="fs-xl">Il faut d’abord un site.</h1>
        <p className="muted">Le contenu s’appuie sur votre marque, votre secteur et vos lecteurs.</p>
        <Link className="btn btn-primary" href="/sites/nouveau">Ajouter un site</Link>
      </div>
    );
  }
  const supabase = await createClient();
  const [{ data: topics, error }, { data: articles }, { data: gsc }] = await Promise.all([
    supabase.from("strategy_topics").select("*").eq("profile_id", site.id).neq("status", "ecarte").order("planned_for", { nullsFirst: false }).returns<StrategyTopic[]>(),
    supabase.from("articles").select("id,title,keyword,status,seo_score,word_count,updated_at,published_url").eq("profile_id", site.id).order("updated_at", { ascending: false }).returns<ArticleRow[]>(),
    supabase.from("gsc_connections").select("profile_id").eq("profile_id", site.id).returns<{ profile_id: string }[]>(),
  ]);
  return <Content key={site.id} site={site} initialTopics={topics ?? []} initialArticles={articles ?? []} hasGsc={(gsc ?? []).length > 0} missingTable={!!error} />;
}
