"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Check, Close, Spinner } from "@/components/atoms/icons";
import { TagInput } from "@/components/molecules/tag-input";
import { useToast } from "@/components/molecules/toast";
import { useSession } from "@/lib/stores/session-store";
import { INTENT_LABEL, type Intent, type KeywordOpportunity } from "@/lib/types";
import "./opportunities.css";

/** A competitor is entered as an address: "example.com" or "https://www.example.com/blog". */
const looksLikeSite = (s: string) => /^(https?:\/\/)?[^\s/]+\.[a-z]{2,}(\/\S*)?$/i.test(s.trim());

export function Opportunities({ initial, missingTable, analysesLeft: initialLeft, analysesTotal, competitorsByProfile }: {
  initial: KeywordOpportunity[]; missingTable: boolean; analysesLeft: number | null; analysesTotal: number | null; competitorsByProfile: Record<string, string[]>;
}) {
  const t = useTranslations("nav");
  const profiles = useSession((s) => s.profiles);
  const profileId = useSession((s) => s.activeProfileId) ?? profiles[0].id;
  const setAnalysesLeft = useSession((s) => s.setAnalysesLeft);
  const profile = profiles.find((p) => p.id === profileId)!;
  const [items, setItems] = useState(initial);
  const [left, setLeft] = useState(initialLeft);
  const [sites, setSites] = useState<Record<string, string[]>>(() => Object.fromEntries(Object.entries(competitorsByProfile).map(([id, list]) => [id, list.filter(looksLikeSite).slice(0, 3)])));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [problems, setProblems] = useState<string[]>([]);
  const { toast } = useToast();

  const competitors = sites[profileId] ?? [];
  const list = useMemo(() => items.filter((o) => o.profile_id === profileId), [items, profileId]);
  const fresh = list.filter((o) => o.status === "nouveau");
  const ignored = (competitorsByProfile[profileId] ?? []).filter((c) => !looksLikeSite(c));

  async function analyse() {
    setBusy(true); setError(""); setProblems([]);
    try {
      const res = await fetch("/api/opportunites/analyser", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile_id: profileId, competitors }) });
      const data = await res.json().catch(() => ({ error: `Le serveur n'a pas répondu à temps (HTTP ${res.status}), réessayez.` }));
      if (!res.ok || data.error) throw new Error(data.error ?? "Analyse impossible");
      setItems((x) => [...data.opportunities, ...x]);
      setLeft(data.analysesLeft); setAnalysesLeft(data.analysesLeft);
      setProblems(data.problems ?? []);
      // Les concurrents utilisés sont gardés dans le site pour la prochaine fois
      if (competitors.length) fetch(`/api/profils/${profileId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ competitors }) }).catch(() => undefined);
      toast(`${data.opportunities.length} mots-clés trouvés.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Analyse impossible");
    } finally { setBusy(false); }
  }

  async function add(o: KeywordOpportunity) {
    setItems((x) => x.map((i) => (i.id === o.id ? { ...i, status: "ajoute" } : i)));
    const res = await fetch(`/api/opportunites/${o.id}/ajouter`, { method: "POST" });
    if (!res.ok) { setItems((x) => x.map((i) => (i.id === o.id ? { ...i, status: "nouveau" } : i))); toast((await res.json().catch(() => ({}))).error ?? "Ajout impossible"); }
  }

  async function discard(o: KeywordOpportunity) {
    setItems((x) => x.filter((i) => i.id !== o.id));
    await fetch(`/api/opportunites/${o.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "ecarte" }) });
  }

  async function addAll() {
    for (const o of fresh) await add(o);
    toast("Mots-clés ajoutés au calendrier de stratégie.");
  }

  return (
    <>
      <header className="stack gap-xs">
        <p className="eyebrow">Opportunités</p>
        <h1 className="page-title">Les mots-clés que vous ne travaillez pas encore.</h1>
        <p className="muted fs-m measure-680">Tournure lit le site de vos concurrents et ce que les internautes tapent dans Google, puis propose les sujets que votre site ne couvre pas. Vous voyez des pistes, pas des volumes de recherche : ils demandent une source de données payante.</p>
      </header>

      {missingTable && <div className="alert alert-warn" role="alert">Les tables d’opportunités n’existent pas encore. Exécutez la migration <code>0011_opportunites.sql</code> dans Supabase.</div>}

      <section className="card card-pad stack gap-s" aria-label="Lancer une analyse">
        <div className="field">
          <label className="label" htmlFor="oc">Concurrents de {profile.name} <span className="hint">3 au maximum, par adresse de site</span></label>
          <TagInput id="oc" value={competitors} onChange={(v) => setSites((s) => ({ ...s, [profileId]: v.filter(looksLikeSite).slice(0, 3) }))} placeholder={t("competitorPlaceholder")} />
          {ignored.length > 0 && <span className="hint">Ignorés, car ce ne sont pas des adresses : {ignored.join(", ")}.</span>}
          <span className="hint">Sans concurrent, Tournure cherche seulement dans les suggestions de Google, à partir des mots-clés et des offres du site.</span>
        </div>
        <div className="row wrap gap-s">
          <button type="button" className="btn btn-primary" onClick={analyse} disabled={busy || left === 0}>{busy ? <Spinner size={16} /> : null}{busy ? "Analyse en cours…" : "Chercher des mots-clés"}</button>
          <span className="hint">
            {analysesTotal !== null && left !== null
              ? `Utilise 1 analyse · il vous en reste ${left} sur ${analysesTotal} ce mois-ci.`
              : "Analyse illimitée sur cette instance."}
            {busy ? " Comptez 30 secondes à une minute." : ""}
          </span>
        </div>
        {error && <p className="alert alert-error" role="alert">{error}</p>}
        {problems.length > 0 && <div className="alert alert-warn" role="status"><strong>Lecture partielle</strong>{problems.map((p) => <span key={p}>{p}</span>)}</div>}
      </section>

      <section className="card stack gap-0" aria-label="Pistes trouvées">
        <div className="row wrap justify-between gap-sm row-divider">
          <div className="stack gap-xxs">
            <h2 className="fs-m">Pistes pour {profile.name}</h2>
            <span className="hint">{fresh.length} nouvelle{fresh.length > 1 ? "s" : ""} · {list.length - fresh.length} déjà traitée{list.length - fresh.length > 1 ? "s" : ""}</span>
          </div>
          {fresh.length > 0 && <button type="button" className="btn btn-secondary btn-sm" onClick={addAll}><Check size={14} />Tout ajouter au calendrier</button>}
        </div>
        {list.length === 0 ? (
          <p className="muted p-m">Aucune piste pour l’instant. Lancez une analyse ci-dessus.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Mot-clé</th><th>Intention</th><th>Origine</th><th aria-label="Actions" /></tr></thead>
              <tbody>
                {list.map((o) => (
                  <tr key={o.id} className={o.status === "ajoute" ? "opportunities-added" : undefined}>
                    <td>
                      <strong>{o.keyword}</strong>
                      {o.reason && <div className="hint">{o.reason}</div>}
                    </td>
                    <td className="nowrap">{INTENT_LABEL[o.intent as Intent]?.label}</td>
                    <td className="nowrap">
                      <span className={`badge ${o.source === "concurrent" ? "badge-info" : "badge-neutral"}`}>{o.source === "concurrent" ? (o.competitor || "Concurrent") : "Suggestion Google"}</span>
                    </td>
                    <td className="nowrap text-right">
                      {o.status === "ajoute" ? (
                        <Link className="btn btn-ghost btn-sm" href="/contenu"><span className="badge badge-ok">Au calendrier</span></Link>
                      ) : (
                        <div className="row gap-xxs justify-end">
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => add(o)}><Check size={14} />Ajouter au calendrier</button>
                          <button type="button" className="btn btn-ghost btn-sm" aria-label="Écarter cette piste" onClick={() => discard(o)}><Close size={14} /></button>
                        </div>
                      )}
                    </td>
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
