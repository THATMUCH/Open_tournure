import Link from "next/link";
import { quotaLimitOf } from "@/lib/credits";
import { createClient } from "@/lib/supabase/server";
import { creditsLeftOf, getActiveProfile, getSession, ownDisplayName } from "@/lib/session";
import { completeness, missingHref } from "@/lib/completeness";
import { formatDate, todayLabel } from "@/lib/format";
import { STATUS_BADGE, STATUS_LABEL, type Article } from "@/lib/types";
import { RefreshList } from "@/components/organisms/refresh-list/refresh-list";
import { Plus } from "@/components/atoms/icons";
import { ScoreRing, scoreTone } from "@/components/atoms/score-ring";
import "./page.css";
import { ProgressBar } from "@/components/atoms/progress-bar";

export const metadata = { title: "Tableau de bord" };

export default async function Dashboard() {
  const site = await getActiveProfile();
  const { account, user } = await getSession();
  const firstName = ownDisplayName(account, user);

  if (!site) {
    return (
      <section className="card empty reveal">
        <p className="eyebrow">Bienvenue</p>
        <h1 className="fs-xxl">Ajoutons votre premier site.</h1>
        <p className="muted measure-520">Donnez son adresse : Tournure en déduit votre ton, vos offres et vos lecteurs. Comptez deux minutes.</p>
        <Link className="btn btn-primary btn-lg" href="/sites/nouveau">Commencer</Link>
      </section>
    );
  }

  const supabase = await createClient();
  const { data: articles } = await supabase.from("articles").select("id,title,status,seo_score,updated_at,created_at,profile_id").eq("profile_id", site.id).order("updated_at", { ascending: false }).limit(50).returns<Article[]>();
  const list = articles ?? [];
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const thisMonth = list.filter((a) => new Date(a.created_at) >= monthStart).length;
  const cmsDrafts = list.filter((a) => a.status === "brouillon_cms");
  const published = list.filter((a) => a.status === "publie").length;
  const articlesLimit = quotaLimitOf("credit");
  const left = creditsLeftOf(account);
  const c = completeness(site);

  return (
    <>
      <header className="row wrap justify-between items-end gap-s">
        <div className="stack gap-xs">
          <p className="eyebrow">{todayLabel()}</p>
          <h1 className="page-title">{firstName ? `Bonjour ${firstName}.` : "Bonjour."}</h1>
          <p className="muted fs-m">
            {cmsDrafts.length ? `${cmsDrafts.length} brouillon${cmsDrafts.length > 1 ? "s" : ""} en attente dans le CMS · ` : ""}
            {left !== null
              ? `${left} article${left > 1 ? "s" : ""} restant${left > 1 ? "s" : ""} ce mois-ci.`
              : `${thisMonth} article${thisMonth > 1 ? "s" : ""} rédigé${thisMonth > 1 ? "s" : ""} ce mois-ci.`}
          </p>
        </div>
        <Link className="btn btn-primary btn-lg" href="/articles/nouveau"><Plus />Nouvel article</Link>
      </header>

      <RefreshList profileId={site.id} />
      <section aria-label="Chiffres du mois" className="grid-auto gap-s grid-min-200">
        <Stat label="Articles ce mois" value={thisMonth} />
        <Stat label="Brouillons CMS" value={cmsDrafts.length} />
        <Stat label="Publiés" value={published} />
        {articlesLimit !== null && left !== null ? (
          <div className="card card-pad stack gap-xs">
            <span className="hint">Articles restants</span>
            <span className="display fs-xxl dashboard-figure">{left}<span className="hint dashboard-unit"> sur {articlesLimit}</span></span>
            <ProgressBar value={articlesLimit ? (left / articlesLimit) * 100 : 0} />
          </div>
        ) : (
          <Stat label="Total d’articles" value={list.length} />
        )}
      </section>

      {c.pct < 80 && c.missing[0] && (
        <section aria-label="Suggestion" className="row wrap reveal gap-s dashboard-suggestion">
          <ScoreRing accent value={c.pct} size={56} label={`Site complet à ${c.pct} %`} />
          <div className="stack grow gap-xxs dashboard-suggestion-text">
            <p className="fw-bold">{site.name} est complet à {c.pct} %.</p>
            <p className="muted">Prochaine étape : {c.missing[0].label.toLowerCase()}. C’est ce qui rend les textes plus fidèles à votre marque.</p>
          </div>
          <Link className="btn btn-secondary btn-sm" href={missingHref(site.id, c.missing[0].tab)}>Compléter</Link>
        </section>
      )}

      <section aria-labelledby="site" className="stack gap-s">
        <div className="row wrap justify-between gap-sm">
          <h2 className="fs-xl" id="site">Ce site</h2>
          <Link className="fw-bold fs-s" href="/sites">Gérer mes sites</Link>
        </div>
        <article className="card card-pad stack gap-s">
          <div className="stack gap-xxs">
            <h3 className="fs-m">{site.name}</h3>
            <span className="hint">{site.site_url?.replace(/^https?:\/\//, "") || "Pas d’adresse renseignée"}</span>
          </div>
          <div className="row wrap gap-xxs">
            {site.sector && <span className="badge badge-neutral">{site.sector.slice(0, 28)}</span>}
            <span className="badge badge-neutral">{site.address === "tu" ? "Tutoiement" : "Vouvoiement"}</span>
          </div>
          <div className="stack gap-xxs">
            <div className="row justify-between fs-xs"><span className="muted">Site complet</span><strong>{c.pct} %</strong></div>
            <ProgressBar value={c.pct} />
          </div>
          <div className="row gap-xs">
            <Link className="btn btn-secondary btn-sm" href="/articles/nouveau">Nouvel article</Link>
            <Link className="btn btn-ghost btn-sm" href={`/sites/${site.id}`}>Paramètres du site</Link>
          </div>
        </article>
      </section>

      <section aria-labelledby="derniers" className="stack gap-s">
        <div className="row wrap justify-between gap-sm">
          <h2 className="fs-xl" id="derniers">Derniers articles</h2>
          <Link className="fw-bold fs-s" href="/contenu">Voir tous mes contenus</Link>
        </div>
        {list.length === 0 ? (
          <div className="card empty">
            <p className="display fs-l">Pas encore d’article.</p>
            <p className="muted">Un mot-clé suffit pour commencer.</p>
            <Link className="btn btn-primary btn-sm" href="/articles/nouveau">Écrire mon premier article</Link>
          </div>
        ) : (
          <div className="card table-wrap">
            <table className="table dashboard-table">
              <thead><tr><th scope="col">Article</th><th scope="col">Statut</th><th scope="col" className="num">Score</th><th scope="col">Modifié</th></tr></thead>
              <tbody>
                {list.slice(0, 6).map((a) => (
                  <tr key={a.id}>
                    <td className="dashboard-title-cell"><Link className="row-link" href={`/articles/${a.id}`}>{a.title}</Link></td>
                    <td><span className={STATUS_BADGE[a.status]}>{STATUS_LABEL[a.status]}</span></td>
                    <td className={`num fw-bold${a.seo_score != null ? ` ${scoreTone(a.seo_score)}` : ""}`}>{a.seo_score ?? "–"}</td>
                    <td className="hint">{formatDate(a.updated_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="card card-pad stack gap-xxs">
      <span className="hint">{label}</span>
      <span className="display fs-xxl dashboard-figure">{value}</span>
    </div>
  );
}
