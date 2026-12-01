"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sanity, SearchConsole, Spinner, WordPress } from "@/components/atoms/icons";
import { useToast } from "@/components/molecules/toast";
import { useSession } from "@/lib/stores/session-store";
import type { ProfileSummary } from "@/lib/types";
import "./connections.css";

export type SanityCfg = { projectId?: string; dataset?: string; docType?: string; urlPrefix?: string; fields?: Record<string, string>; language?: string; kinds?: Record<string, unknown>; extras?: string[]; manualKinds?: Record<string, string> };
export type Conn = { id: string; profile_id: string; kind: "wordpress" | "sanity"; site_url: string; username: string; publish_mode: "draft" | "publish"; config?: SanityCfg };

export type GscConn = { id: string; profile_id: string; property: string; google_email: string | null };

export function Connections({ connections, gscConnections, notice }: { connections: Conn[]; gscConnections: GscConn[]; notice?: string }) {
  const site = useSession((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  const { toast } = useToast();
  useEffect(() => { if (notice) toast(notice); }, [notice]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <header className="stack gap-xs">
        <h1 className="page-title">Connexions</h1>
        <p className="muted">Votre site publie vers WordPress ou Sanity et peut suivre ses résultats dans Google Search Console. Webflow, Shopify et HubSpot arrivent dans une prochaine version.</p>
      </header>
      {!site && <div className="card empty"><p className="muted">Ajoutez d’abord un site.</p></div>}
      {site && (
        <div className="grid-auto grid-min-420">
          <CmsCard key={site.id} profile={site} conns={connections.filter((c) => c.profile_id === site.id)} toast={toast} />
        </div>
      )}
      {site && (
        <>
          <header className="stack gap-xs">
            <h2 className="fs-xl">Google Search Console</h2>
            <p className="muted">Suivez les clics, les impressions et la position de chaque site. Tournure ne fait que lire vos données.</p>
          </header>
          <div className="grid-auto grid-min-420">
            <GscCard key={site.id} profile={site} conn={gscConnections.find((c) => c.profile_id === site.id)} toast={toast} />
          </div>
        </>
      )}
      <section className="card card-pad stack gap-xs no-shadow">
        <h2 className="fs-m">Créer un mot de passe d’application WordPress</h2>
        <ol className="muted gap-xxs bullet-list">
          <li>Dans WordPress, ouvrez Comptes, puis votre profil.</li>
          <li>Tout en bas, section « Mots de passe d’application », donnez un nom (par exemple Tournure) et cliquez sur Ajouter.</li>
          <li>Copiez le mot de passe affiché et collez-le ici. Votre mot de passe habituel n’est jamais demandé.</li>
        </ol>
      </section>
    </>
  );
}

type TestStep = { label: string; ok: boolean; warn?: boolean; detail?: string; fix?: { docType?: string } };

/** Teste la connexion de bout en bout : droits, puis envoi réel d'un brouillon de test supprimé aussitôt. */
function ConnectionTest({ id, kind }: { id: string; kind: "wordpress" | "sanity" }) {
  const router = useRouter();
  const [fixing, setFixing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState<TestStep[] | null>(null);
  const [error, setError] = useState("");

  async function run() {
    setBusy(true); setError(""); setSteps(null);
    try {
      const res = await fetch(`/api/connexions/${id}/test`, { method: "POST" });
      const data = await res.json().catch(() => ({ error: `Le serveur n'a pas répondu (HTTP ${res.status}).` }));
      if (!res.ok) throw new Error(data.error);
      setSteps(data.steps);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Test impossible");
    } finally { setBusy(false); }
  }

  const fix = steps?.find((st) => st.fix)?.fix;

  /** Applique le type de document et les champs détectés dans les articles, puis relance le test. */
  async function applyFix() {
    setFixing(true); setError("");
    try {
      const res = await fetch(`/api/connexions/${id}/champs`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ doc_type: fix?.docType }) });
      const data = await res.json().catch(() => ({ error: `Le serveur n'a pas répondu (HTTP ${res.status}).` }));
      if (!res.ok) throw new Error(data.error);
      router.refresh();
      await run();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Correction impossible");
    } finally { setFixing(false); }
  }

  const allOk = steps?.every((s) => s.ok);
  return (
    <div className="stack gap-xs">
      <button type="button" className="btn btn-secondary btn-sm self-start" onClick={run} disabled={busy}>
        {busy ? <Spinner size={14} /> : null}{busy ? "Test en cours…" : "Tester l’envoi"}
      </button>
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {steps && (
        <div className={`alert ${allOk ? "alert-info" : steps.some((s) => !s.ok && !s.warn) ? "alert-error" : "alert-warn"} gap-xxs`} role="status">
          <strong>{allOk ? "Tout fonctionne : un brouillon de test a été créé puis supprimé." : steps.some((s) => !s.ok && !s.warn) ? "L’envoi ne fonctionnera pas tel quel." : "L’envoi fonctionne, avec une réserve."}</strong>
          <ul className="gap-xxs bullet-list">
            {steps.map((st) => (
              <li className="connections-check-item" key={st.label}>
                <span aria-hidden>{st.ok ? "✓" : st.warn ? "!" : "✗"}</span> {st.label}{st.detail ? <span className="hint"> : {st.detail}</span> : null}
              </li>
            ))}
          </ul>
          {kind === "sanity" && fix && (
            <button type="button" className="btn btn-primary btn-sm self-start" onClick={applyFix} disabled={fixing || busy}>
              {fixing ? <Spinner size={14} /> : null}{fix.docType ? `Utiliser le type « ${fix.docType} » et ses champs` : "Utiliser les champs trouvés"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function CmsCard({ profile, conns, toast }: { profile: Pick<ProfileSummary, "id" | "name" | "site_url">; conns: Conn[]; toast: (m: string) => void }) {
  const [kind, setKind] = useState<"wordpress" | "sanity">(conns.find((c) => c.kind === "wordpress") ? "wordpress" : conns[0]?.kind ?? "wordpress");
  const conn = conns.find((c) => c.kind === kind);
  return (
    <div className="stack gap-xs">
      <div className="seg self-start" role="group" aria-label={`Type de publication pour ${profile.name}`}>
        <button type="button" aria-pressed={kind === "wordpress"} onClick={() => setKind("wordpress")}>WordPress</button>
        <button type="button" aria-pressed={kind === "sanity"} onClick={() => setKind("sanity")}>Sanity</button>
      </div>
      {kind === "wordpress" ? <WpCard key="wp" profile={profile} conn={conn} toast={toast} /> : <SanityCard key="sanity" profile={profile} conn={conn} toast={toast} />}
    </div>
  );
}

function WpCard({ profile, conn, toast }: { profile: Pick<ProfileSummary, "id" | "name" | "site_url">; conn?: Conn; toast: (m: string) => void }) {
  const router = useRouter();
  const [editing, setEditing] = useState(!conn);
  const [site, setSite] = useState(conn?.site_url ?? profile.site_url ?? "");
  const [username, setUsername] = useState(conn?.username ?? "");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"draft" | "publish">(conn?.publish_mode ?? "draft");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const res = await fetch("/api/connexions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile_id: profile.id, site_url: site, username, app_password: password, publish_mode: mode }) });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { setError(data.error); return; }
    setPassword(""); setEditing(false); toast(`WordPress connecté (compte ${data.who}).`); router.refresh();
  }

  async function disconnect() {
    if (!conn || !window.confirm("Déconnecter ce site ? Les articles déjà publiés restent en ligne.")) return;
    await fetch(`/api/connexions/${conn.id}`, { method: "DELETE" });
    toast("WordPress déconnecté."); setEditing(true); router.refresh();
  }

  return (
    <article className={`card card-pad stack gap-s${conn ? " card-active" : ""}`}>
      <div className="row gap-sm">
        <span className="items-center justify-center fw-bold connections-logo" aria-hidden><WordPress size={22} /></span>
        <div className="stack grow"><h2 className="fs-m">{profile.name}</h2><span className="hint">WordPress</span></div>
        <span className={conn ? "badge badge-ok" : "badge badge-neutral"}>{conn ? "Connecté" : "Non connecté"}</span>
      </div>
      {conn && !editing ? (
        <>
          <div className="stack gap-xxs fs-s connections-status-box">
            <span>Site : <strong>{conn.site_url.replace(/^https?:\/\//, "")}</strong></span>
            <span>Compte : <strong>{conn.username}</strong></span>
            <span>Envoi : <strong>{conn.publish_mode === "draft" ? "en brouillon, à relire dans WordPress" : "publication directe"}</strong></span>
          </div>
          <div className="row gap-xs">
            <button className="btn btn-secondary btn-sm" onClick={() => setEditing(true)}>Modifier</button>
            <button className="btn btn-ghost btn-sm" onClick={disconnect}>Déconnecter</button>
          </div>
          <ConnectionTest id={conn.id} kind={conn.kind} />
        </>
      ) : (
        <form onSubmit={save} className="stack gap-sm">
          <div className="field"><label className="label" htmlFor={`s-${profile.id}`}>Adresse du site</label><input id={`s-${profile.id}`} className="input" required value={site} onChange={(e) => setSite(e.target.value)} placeholder="https://votre-site.fr" /></div>
          <div className="field"><label className="label" htmlFor={`u-${profile.id}`}>Identifiant WordPress</label><input id={`u-${profile.id}`} className="input" required autoComplete="off" value={username} onChange={(e) => setUsername(e.target.value)} /></div>
          <div className="field"><label className="label" htmlFor={`p-${profile.id}`}>Mot de passe d’application</label><input id={`p-${profile.id}`} className="input" required type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="xxxx xxxx xxxx xxxx xxxx xxxx" /></div>
          <div className="row wrap justify-between gap-xs">
            <span className="label" id={`m-${profile.id}`}>Envoi des articles</span>
            <div className="seg" role="group" aria-labelledby={`m-${profile.id}`}>
              <button type="button" aria-pressed={mode === "draft"} onClick={() => setMode("draft")}>En brouillon</button>
              <button type="button" aria-pressed={mode === "publish"} onClick={() => setMode("publish")}>Publication directe</button>
            </div>
          </div>
          {error && <p className="alert alert-error" role="alert">{error}</p>}
          <div className="row gap-xs">
            <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? <Spinner size={14} /> : null}Tester et enregistrer</button>
            {conn && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>Annuler</button>}
          </div>
        </form>
      )}
    </article>
  );
}

const SANITY_LABELS: Record<string, string> = { title: "Titre", slug: "Slug", body: "Contenu", excerpt: "Résumé", metaTitle: "Meta title", metaDescription: "Meta description", cover: "Image à la une", date: "Date" };
const SANITY_DEFAULTS: Record<string, string> = { title: "title", slug: "slug", body: "body", excerpt: "excerpt", metaTitle: "", metaDescription: "", cover: "", date: "" };

function SanityCard({ profile, conn, toast }: { profile: Pick<ProfileSummary, "id" | "name" | "site_url">; conn?: Conn; toast: (m: string) => void }) {
  const router = useRouter();
  const cfg = conn?.config ?? {};
  const [editing, setEditing] = useState(!conn);
  const [projectId, setProjectId] = useState(cfg.projectId ?? "");
  const [dataset, setDataset] = useState(cfg.dataset ?? "production");
  const [token, setToken] = useState("");
  const [docType, setDocType] = useState(cfg.docType ?? "post");
  const [site, setSite] = useState(conn?.site_url ?? profile.site_url ?? "");
  const [prefix, setPrefix] = useState(cfg.urlPrefix ?? "blog");
  const [fields, setFields] = useState<Record<string, string>>({ ...SANITY_DEFAULTS, ...(cfg.fields ?? {}) });
  const [mode, setMode] = useState<"draft" | "publish">(conn?.publish_mode ?? "draft");
  const [language, setLanguage] = useState(cfg.language ?? "fr");
  const [detecting, setDetecting] = useState(false);
  const [detected, setDetected] = useState<{ names: string[]; multilingual: boolean } | null>(null);
  const [extras, setExtras] = useState<string[]>(cfg.extras ?? []);
  // Types multilingues saisis à la main, par contenu de Tournure (titre, slug…)
  const I18N_KEYS = ["title", "slug", "body", "excerpt", "metaTitle", "metaDescription"] as const;
  const [i18nTypes, setI18nTypes] = useState<Record<string, string>>(() => Object.fromEntries(I18N_KEYS.map((k) => [k, cfg.manualKinds?.[cfg.fields?.[k] ?? ""] ?? ""])));
  const [types, setTypes] = useState<{ type: string; count: number }[]>([]);
  const [candidates, setCandidates] = useState<{ name: string; type: string; count: number; sample: string[] }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  /** Lit un article existant pour proposer les champs et repérer ceux qui sont multilingues. */
  async function detect() {
    setDetecting(true); setError("");
    try {
      const res = await fetch("/api/connexions/sanity-schema", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ project_id: projectId, dataset, token, doc_type: docType }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setTypes(data.types ?? []);
      if (!data.fields.length) {
        setError(data.types?.length ? `Aucun article de type « ${docType} » dans Sanity. Choisissez ci-dessous le type de vos articles.` : `Aucun article de type « ${docType} » dans Sanity : renseignez les champs à la main.`);
        return;
      }
      setFields((f) => ({ ...f, ...(Object.fromEntries(Object.entries(data.guess as Record<string, string | undefined>).filter(([, v]) => v)) as Record<string, string>) }));
      setLanguage(data.language);
      const found = data.candidates as { name: string; type: string; count: number; sample: string[] }[];
      setCandidates(found);
      // Catégorie, auteur, couleur : cochés d'office ; le reste reste au choix
      setExtras((x) => [...new Set([...x, ...found.filter((c) => /categ|auteur|author|couleur|color/i.test(c.name)).map((c) => c.name)])]);
      setDetected({ names: data.fields.map((x: { name: string }) => x.name), multilingual: data.fields.some((x: { i18n?: unknown }) => x.i18n) });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Détection impossible");
    } finally { setDetecting(false); }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const res = await fetch("/api/connexions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "sanity", language, extras, i18n_types: Object.fromEntries(Object.entries(i18nTypes).filter(([, v]) => v.trim())), profile_id: profile.id, project_id: projectId, dataset, token, doc_type: docType, site_url: site, url_prefix: prefix, fields, publish_mode: mode }) });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { setError(data.error); return; }
    setToken(""); setEditing(false); router.refresh();
    toast(`Sanity connecté (${data.who}).${data.detectError ? ` Champs non détectés : ${data.detectError}.` : !data.articlesFound ? " Aucun article existant pour détecter les champs." : data.multilingual ? " Champs multilingues détectés." : ""}`);
  }

  async function disconnect() {
    if (!conn || !window.confirm("Déconnecter Sanity ? Les articles déjà envoyés restent dans Sanity.")) return;
    await fetch(`/api/connexions/${conn.id}`, { method: "DELETE" });
    toast("Sanity déconnecté."); setEditing(true); router.refresh();
  }

  const id = (k: string) => `sn-${k}-${profile.id}`;
  return (
    <article className={`card card-pad stack gap-s${conn ? " card-active" : ""}`}>
      <div className="row gap-sm">
        <span className="items-center justify-center fw-bold connections-logo" aria-hidden><Sanity size={22} /></span>
        <div className="stack grow"><h2 className="fs-m">{profile.name}</h2><span className="hint">Sanity</span></div>
        <span className={conn ? "badge badge-ok" : "badge badge-neutral"}>{conn ? "Connecté" : "Non connecté"}</span>
      </div>
      {conn && !editing ? (
        <>
          <div className="stack gap-xxs fs-s connections-status-box">
            <span>Projet : <strong>{cfg.projectId}</strong> · jeu de données <strong>{cfg.dataset}</strong></span>
            <span>Type de document : <strong>{cfg.docType}</strong></span>
            <span>Envoi : <strong>{conn.publish_mode === "draft" ? "en brouillon, à publier dans Sanity Studio" : "publication directe"}</strong></span>
          </div>
          <div className="row gap-xs">
            <button className="btn btn-secondary btn-sm" onClick={() => setEditing(true)}>Modifier</button>
            <button className="btn btn-ghost btn-sm" onClick={disconnect}>Déconnecter</button>
          </div>
          <ConnectionTest id={conn.id} kind={conn.kind} />
        </>
      ) : (
        <form onSubmit={save} className="stack gap-sm">
          <div className="row wrap gap-sm">
            <div className="field grow"><label className="label" htmlFor={id("p")}>Identifiant du projet</label><input id={id("p")} className="input" required autoComplete="off" value={projectId} onChange={(e) => setProjectId(e.target.value)} placeholder="abc123de" /></div>
            <div className="field grow"><label className="label" htmlFor={id("d")}>Jeu de données</label><input id={id("d")} className="input" required value={dataset} onChange={(e) => setDataset(e.target.value)} /></div>
          </div>
          <div className="field"><label className="label" htmlFor={id("t")}>Jeton d’API (droit d’écriture)</label><input id={id("t")} className="input" required type="password" autoComplete="new-password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="sk…" /><span className="hint">Sanity → manage.sanity.io → votre projet → API → Tokens → Add API token, rôle Editor.</span></div>
          <div className="row wrap gap-sm">
            <div className="field grow"><label className="label" htmlFor={id("y")}>Type de document</label><input id={id("y")} className="input" required value={docType} onChange={(e) => setDocType(e.target.value)} /></div>
            <div className="field grow"><label className="label" htmlFor={id("s")}>Adresse du site <span className="hint">pour le lien de l’article</span></label><input id={id("s")} className="input" value={site} onChange={(e) => setSite(e.target.value)} placeholder="https://votre-site.fr" /></div>
            <div className="field grow"><label className="label" htmlFor={id("x")}>Dossier des articles</label><input id={id("x")} className="input" value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="blog" /></div>
          </div>
          <details open={!!detected || types.length > 0}>
            <summary className="label connections-summary">Noms des champs de votre schéma</summary>
            <div className="row wrap gap-xs mt-xs">
              <button type="button" className="btn btn-secondary btn-sm" onClick={detect} disabled={detecting || !projectId || !token}>{detecting ? <Spinner size={14} /> : null}{detecting ? "Lecture…" : "Détecter depuis un article existant"}</button>
              <span className="hint">{token ? "Tournure lit un de vos articles pour retrouver les champs, y compris les champs multilingues." : "Saisissez d’abord le jeton d’API."}</span>
            </div>
            {types.length > 0 && (
              <div className="stack gap-xxs mt-xs">
                <span className="label">Types de documents trouvés dans votre Sanity</span>
                <div className="row wrap gap-xxs">
                  {types.map((t) => (
                    <button key={t.type} type="button" className="btn btn-sm btn-toggle" aria-pressed={docType === t.type} onClick={() => { setDocType(t.type); setError(""); }}>{t.type} ({t.count})</button>
                  ))}
                </div>
                <span className="hint">Cliquez sur le type de vos articles, puis relancez la détection.</span>
              </div>
            )}
            {detected && <p className="alert alert-info mt-xs">{detected.multilingual ? `Champs multilingues détectés : Tournure écrit en « ${language} » uniquement, les autres langues restent vides.` : "Champs détectés. Vos champs ne sont pas multilingues."}</p>}
            {(candidates.length > 0 || extras.length > 0) && (
              <fieldset className="stack gap-xxs connections-fieldset-spaced">
                <legend className="label">À choisir pour chaque article <span className="hint">Tournure lit les valeurs possibles dans Sanity</span></legend>
                {[...new Map([...extras.map((n) => [n, candidates.find((c) => c.name === n) ?? { name: n, type: "", count: 0, sample: [] }] as const), ...candidates.map((c) => [c.name, c] as const)]).values()].map((c) => (
                  <label key={c.name} className="row gap-xs">
                    <input type="checkbox" checked={extras.includes(c.name)} onChange={(e) => setExtras((x) => (e.target.checked ? [...x, c.name] : x.filter((n) => n !== c.name)))} />
                    <strong>{c.name}</strong>
                    {c.count > 0 && <span className="hint">{c.type === "reference" ? "documents liés" : "valeurs"} : {c.sample.join(", ")}{c.count > 3 ? "…" : ""}</span>}
                  </label>
                ))}
              </fieldset>
            )}
            <datalist id={`fl-${profile.id}`}>{(detected?.names ?? []).map((n) => <option key={n} value={n} />)}</datalist>
            <div className="grid-auto gap-xs mt-xs grid-min-150">
              {Object.keys(SANITY_LABELS).map((k) => (
                <div className="field" key={k}><label className="label" htmlFor={id(k)}>{SANITY_LABELS[k]}</label><input id={id(k)} className="input" list={`fl-${profile.id}`} value={fields[k] ?? ""} onChange={(e) => setFields((f) => ({ ...f, [k]: e.target.value }))} placeholder={k === "metaTitle" || k === "metaDescription" || k === "cover" ? (k === "cover" ? "par exemple mainImage" : "vide = non envoyé") : ""} /></div>
              ))}
            </div>
            <details className="connections-details">
              <summary className="label connections-summary">Champs multilingues, saisie manuelle <span className="hint">si Tournure ne les détecte pas</span></summary>
              <p className="hint connections-help">Si le Studio affiche « must be of type <code>internationalizedArrayString</code> », copiez ce type dans le champ concerné (déroulez « Developer info » sous l’erreur). Laissez vide pour un champ simple.</p>
              <div className="grid-auto gap-xs grid-min-220">
                {I18N_KEYS.map((k) => (
                  <div className="field" key={k}>
                    <label className="label" htmlFor={id(`i18n-${k}`)}>{SANITY_LABELS[k]}</label>
                    <input id={id(`i18n-${k}`)} className="input" value={i18nTypes[k] ?? ""} onChange={(e) => setI18nTypes((t) => ({ ...t, [k]: e.target.value }))} placeholder="internationalizedArray…" />
                  </div>
                ))}
              </div>
            </details>
            <p className="hint mt-xs">Le contenu est envoyé en Portable Text, le slug sous forme de champ « slug ». Laissez vide un champ que votre schéma n’a pas : sans nom de champ image, l’image à la une n’est pas envoyée. Les images du texte sont ajoutées au contenu en blocs image.</p>
          </details>
          <div className="row wrap justify-between gap-xs">
            <span className="label" id={`sm-${profile.id}`}>Envoi des articles</span>
            <div className="seg" role="group" aria-labelledby={`sm-${profile.id}`}>
              <button type="button" aria-pressed={mode === "draft"} onClick={() => setMode("draft")}>En brouillon</button>
              <button type="button" aria-pressed={mode === "publish"} onClick={() => setMode("publish")}>Publication directe</button>
            </div>
          </div>
          {error && <p className="alert alert-error" role="alert">{error}</p>}
          <div className="row gap-xs">
            <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? <Spinner size={14} /> : null}Tester et enregistrer</button>
            {conn && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>Annuler</button>}
          </div>
        </form>
      )}
    </article>
  );
}

type GscData = { sites: string[]; stats: { clicks: number; impressions: number; position: number | null; pages: { url: string; clicks: number; impressions: number; position: number }[] } };

function GscCard({ profile, conn, toast }: { profile: Pick<ProfileSummary, "id" | "name" | "site_url">; conn?: GscConn; toast: (m: string) => void }) {
  const router = useRouter();
  const isOwner = useSession((s) => !!s.user && s.account?.user_id === s.user.id);
  const [data, setData] = useState<GscData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!conn) return;
    setData(null); setError("");
    fetch(`/api/gsc/${conn.id}`).then(async (r) => {
      const d = await r.json();
      if (!r.ok) setError(d.error); else setData(d);
    }).catch(() => setError("Search Console est injoignable."));
  }, [conn?.id, conn?.property]); // eslint-disable-line react-hooks/exhaustive-deps

  async function change(property: string) {
    if (!conn) return;
    await fetch(`/api/gsc/${conn.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ property }) });
    router.refresh();
  }

  async function disconnect() {
    if (!conn || !window.confirm("Déconnecter Search Console pour ce site ?")) return;
    await fetch(`/api/gsc/${conn.id}`, { method: "DELETE" });
    toast("Search Console déconnecté."); router.refresh();
  }

  return (
    <article className={`card card-pad stack gap-s${conn ? " card-active" : ""}`}>
      <div className="row gap-sm">
        <span className="items-center justify-center fw-bold connections-logo" aria-hidden><SearchConsole size={22} /></span>
        <div className="stack grow"><h2 className="fs-m">{profile.name}</h2><span className="hint">Search Console</span></div>
        <span className={conn ? "badge badge-ok" : "badge badge-neutral"}>{conn ? "Connecté" : "Non connecté"}</span>
      </div>
      {!conn ? (
        <a className="btn btn-primary btn-sm self-start" href={`/api/gsc/connect?profile=${profile.id}`}>Connecter Search Console</a>
      ) : (
        <>
          <div className="stack gap-xs">
            <label className="label" htmlFor={`g-${profile.id}`}>Propriété suivie</label>
            <select id={`g-${profile.id}`} className="input" value={conn.property} onChange={(e) => change(e.target.value)} disabled={!isOwner}>
              {(data?.sites.includes(conn.property) ? data.sites : [conn.property, ...(data?.sites ?? [])]).map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            {!isOwner && <span className="hint">Seul le propriétaire du compte peut changer la propriété suivie.</span>}
            {conn.google_email && <span className="hint">Compte Google : {conn.google_email}</span>}
          </div>
          {error && <p className="alert alert-error" role="alert">{error}</p>}
          {!data && !error && <span className="hint">Chargement des chiffres…</span>}
          {data && (
            <>
              <div className="row wrap gap-s">
                <div className="stack"><span className="hint">Clics, 28 jours</span><span className="display fs-xl">{data.stats.clicks}</span></div>
                <div className="stack"><span className="hint">Impressions</span><span className="display fs-xl">{data.stats.impressions}</span></div>
                <div className="stack"><span className="hint">Position moyenne</span><span className="display fs-xl">{data.stats.position ?? "–"}</span></div>
              </div>
              {data.stats.pages.length > 0 && (
                <ul className="muted gap-xxs fs-s bullet-list">
                  {data.stats.pages.map((pg) => <li key={pg.url}>{pg.url.replace(/^https?:\/\/[^/]+/, "") || "/"} : {pg.clicks} clic{pg.clicks > 1 ? "s" : ""}, position {pg.position}</li>)}
                </ul>
              )}
            </>
          )}
          <div className="row gap-xs">
            <button className="btn btn-ghost btn-sm" onClick={disconnect}>Déconnecter</button>
          </div>
        </>
      )}
    </article>
  );
}
