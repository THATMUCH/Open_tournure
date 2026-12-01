import Link from "next/link";
import { getProfiles } from "@/lib/session";
import { completeness } from "@/lib/completeness";
import { Plus } from "@/components/atoms/icons";
import { maxProfiles } from "@/lib/limits";
import "./page.css";
import { ProgressBar } from "@/components/atoms/progress-bar";

export const metadata = { title: "Mes sites" };

export default async function Profils() {
  const profiles = await getProfiles();
  const max = maxProfiles();
  return (
    <>
      <header className="row wrap justify-between items-end gap-s">
        <div className="stack gap-xs">
          <h1 className="page-title">Mes sites</h1>
          <p className="muted">Un site par marque ou par public. Chacun garde son ton, ses sources et ses règles.</p>
        </div>
        {max === null || profiles.length < max
          ? <Link href="/sites/nouveau" className="btn btn-primary"><Plus />Ajouter un site</Link>
          : <span className="hint">{profiles.length} sites sur {max} utilisés</span>}
      </header>
      {profiles.length === 0 ? (
        <div className="card empty">
          <p className="display fs-l">Aucun site pour l’instant.</p>
          <Link className="btn btn-primary" href="/sites/nouveau">Ajouter mon premier site</Link>
        </div>
      ) : (
        <div className="grid-auto">
          {profiles.map((p) => {
            const c = completeness(p);
            return (
              <Link key={p.id} href={`/sites/${p.id}`} className="card card-pad stack gap-s profiles-card-link">
                <h2 className="fs-m">{p.name}</h2>
                <span className="hint">{p.site_url?.replace(/^https?:\/\//, "") || "Pas de site"}</span>
                <div className="row justify-between fs-xs"><span className="muted">Site complet</span><strong>{c.pct} %</strong></div>
                <ProgressBar value={c.pct} />
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
