"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Close, Plus, Spinner } from "@/components/atoms/icons";
import { scoreBadge } from "@/components/atoms/score-ring";
import { ActionMenu, type ActionItem } from "@/components/molecules/action-menu";
import { Notice } from "@/components/molecules/notice";
import { TagInput } from "@/components/molecules/tag-input";
import { useToast } from "@/components/molecules/toast";
import { Drawer } from "@/components/organisms/drawer";
import { EXPORT_FORMATS, exportUrl } from "@/lib/export-formats";
import { useLocale } from "next-intl";
import { intlTag } from "@/i18n/config";
import { formatDate, formatNumber } from "@/lib/format";
import { STAGES, STAGE_BADGE, STAGE_LABEL, monthGrid, toContentItems, type ArticleRow, type ContentItem, type FilterId } from "@/lib/content";
import { useProductionStore } from "@/lib/stores/production-store";
import { selectCreditsLeft, useSession } from "@/lib/stores/session-store";
import { useProfileAutosave } from "@/lib/use-profile-autosave";
import { INTENT_LABEL, preferredCms, type BrandProfile, type Intent, type StrategyTopic } from "@/lib/types";
import { QueueBoard } from "@/components/organisms/queue-board/queue-board";
import { SeoRules } from "./seo-rules";
import "./content.css";

type TabId = "sujets" | "contenus" | "regles";

const dateLabel = (iso: string | null, locale: string) => (iso ? new Intl.DateTimeFormat(intlTag(locale), { weekday: "short", day: "numeric", month: "short" }).format(new Date(iso + "T12:00:00")) : (locale === "en" ? "No date" : "Sans date"));
const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export function Content({ site, initialTopics, initialArticles, hasGsc, missingTable }: {
  site: BrandProfile; initialTopics: StrategyTopic[]; initialArticles: ArticleRow[]; hasGsc: boolean; missingTable: boolean;
}) {
  const router = useRouter();
  const locale = useLocale();
  const { p, update, saveState } = useProfileAutosave(site);
  const profileId = site.id;
  const [topics, setTopics] = useState(initialTopics);
  const [articles, setArticles] = useState(initialArticles);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [manual, setManual] = useState("");
  const [tab, setTab] = useState<TabId>(initialTopics.length + initialArticles.length ? "contenus" : "sujets");
  const [view, setView] = useState<"liste" | "calendrier">("liste");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  // Mois affiché : celui du prochain contenu daté, sinon le mois en cours
  const [month, setMonth] = useState(() => {
    const now = new Date();
    const next = initialTopics.map((t) => t.planned_for).filter((d): d is string => !!d && d >= now.toLocaleDateString("sv-SE")).sort()[0];
    const d = next ? new Date(next + "T12:00:00") : now;
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const [filter, setFilter] = useState<FilterId>("tous");
  const [q, setQ] = useState("");
  const credits = useSession(selectCreditsLeft);
  const setCredits = useSession((s) => s.setCreditsLeft);
  const running = useProductionStore((s) => s.running);
  const progress = useProductionStore((s) => s.progress);
  const errors = useProductionStore((s) => s.errors);
  const patches = useProductionStore((s) => s.patches);
  const startProduction = useProductionStore((s) => s.start);
  const stopProduction = useProductionStore((s) => s.stop);
  const setTopicError = useProductionStore((s) => s.setTopicError);
  const resetProduction = useProductionStore((s) => s.reset);
  const [sending, setSending] = useState(false);
  const [sendNotice, setSendNotice] = useState<string | null>(null);
  const { toast } = useToast();
  const { publish_per_week: perWeek, publish_weeks: weeks, auto_publish: autoPublish } = p;

  // Reporte les statuts décidés par la boucle de production (y compris ceux survenus pendant une autre page)
  useEffect(() => {
    const ids = Object.keys(patches);
    if (ids.length) setTopics((x) => x.map((t) => (patches[t.id] ? { ...t, ...patches[t.id] } : t)));
  }, [patches]);
  useEffect(() => resetProduction, [resetProduction]);

  // Une fois la rédaction en lot terminée, relit la liste (scores et titres des nouveaux articles)
  useEffect(() => { if (!running && Object.keys(patches).length) router.refresh(); }, [running, patches, router]);
  useEffect(() => {
    if (useProductionStore.getState().running) return;
    setTopics(initialTopics); setArticles(initialArticles);
  }, [initialTopics, initialArticles]);

  const items = useMemo(() => toContentItems(topics, articles), [topics, articles]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return items.filter((i) => (filter === "tous" || i.stage === filter) && (!s || `${i.title} ${i.keyword}`.toLowerCase().includes(s)));
  }, [items, filter, q]);
  // Filtre « Idée » : le score n'existe pas encore, on accepte ou on refuse en un clic
  const ideasOnly = filter === "idee";
  // Pas de score avant la rédaction : ni sur les idées, ni sur les sujets acceptés
  const showScore = filter !== "idee" && filter !== "accepte";
  const count = (id: FilterId) => (id === "tous" ? items.length : items.filter((i) => i.stage === id).length);
  // Un filtre par statut présent dans la liste (et celui qui est choisi)
  const filters: { id: FilterId; label: string }[] = [
    { id: "tous", label: "Tous" },
    ...STAGES.filter((st) => st === filter || items.some((i) => i.stage === st)).map((st) => ({ id: st, label: STAGE_LABEL[st] })),
  ];

  const accepted = topics.filter((t) => t.status === "valide");
  const proposed = topics.filter((t) => t.status === "propose");
  const cmsKinds = useSession((s) => s.cms);
  const cms = preferredCms(cmsKinds[profileId]);
  const cmsName = cms === "sanity" ? "Sanity" : "WordPress";
  const ready = topics.filter((t) => t.status === "pret" && t.article_id);

  async function suggest() {
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/strategie/suggestions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile_id: profileId, keywords: p.keywords.slice(0, 20), per_week: perWeek, weeks }) });
      const data = await res.json().catch(() => ({ error: `Le serveur n'a pas répondu à temps (HTTP ${res.status}), réessayez.` }));
      if (!res.ok || data.error) throw new Error(data.error ?? "Proposition impossible");
      setTopics((x) => [...x, ...data.topics]);
      toast(data.searchConsole ? "Sujets proposés, avec vos données Search Console." : "Sujets proposés.");
      setTab("contenus");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Proposition impossible");
    } finally { setBusy(false); }
  }

  async function patch(id: string, fields: Partial<StrategyTopic>) {
    setTopics((x) => x.map((t) => (t.id === id ? { ...t, ...fields } : t)));
    const res = await fetch(`/api/strategie/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(fields) });
    if (!res.ok) toast((await res.json()).error ?? "Enregistrement impossible");
  }

  async function discard(id: string) {
    setTopics((x) => x.filter((t) => t.id !== id));
    await fetch(`/api/strategie/${id}`, { method: "DELETE" });
  }

  async function addManual(e: React.FormEvent) {
    e.preventDefault();
    if (!manual.trim()) return;
    const res = await fetch("/api/strategie", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile_id: profileId, keyword: manual }) });
    const data = await res.json();
    if (!res.ok) { toast(data.error); return; }
    setTopics((x) => [...x, data.topic]);
    setManual("");
  }

  const validateAll = () => proposed.forEach((t) => patch(t.id, { status: "valide" }));

  /** Lance la rédaction des sujets acceptés, un par un. La boucle vit dans le store : elle continue si vous changez de page. */
  function produce(queue: StrategyTopic[]) {
    void startProduction([...queue].sort((a, b) => (a.planned_for ?? "9").localeCompare(b.planned_for ?? "9")), setCredits);
  }

  /** Envoie les articles prêts vers le site, datés selon le calendrier. */
  async function sendAll() {
    if (!cms || !ready.length) return;
    const wantSchedule = autoPublish && cms === "wordpress";
    if (wantSchedule && !window.confirm("Les articles seront mis en ligne automatiquement aux dates prévues, sans autre relecture. Continuer ?")) return;
    setSending(true); setSendNotice(null);
    let ok = 0, failed = 0, message = "";
    for (const t of ready) {
      try {
        const res = await fetch(`/api/articles/${t.article_id}/publier`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "draft", date: t.planned_for ?? undefined, schedule: wantSchedule }),
        });
        const data = await res.json().catch(() => ({ error: "Réponse illisible" }));
        if (!res.ok) { failed++; message = data.error ?? ""; setTopicError(t.id, message); continue; }
        ok++;
        setArticles((x) => x.map((a) => (a.id === t.article_id ? { ...a, status: wantSchedule ? "planifie" : "brouillon_cms" } : a)));
        patch(t.id, { status: "publie" });
      } catch { failed++; message = "Connexion interrompue."; }
    }
    setSending(false);
    const summary = `${ok} article${ok > 1 ? "s" : ""} envoyé${ok > 1 ? "s" : ""} vers ${cmsName}${failed ? `, ${failed} en échec` : ""}`;
    if (failed) setSendNotice(`${summary}${message ? ` · ${message}` : ""}`); else toast(summary);
  }

  /** Une seule action principale par statut, plus les actions secondaires. */
  function actions(i: ContentItem) {
    const t = i.topic;
    const article = i.article;
    const open = article && <Link className="btn btn-secondary btn-sm" href={`/articles/${article.id}`}>{i.stage === "relire" ? "Relire" : "Voir"}</Link>;
    switch (i.stage) {
      case "idee":
        return (
          <>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => patch(t!.id, { status: "valide" })}><Check size={14} />Accepter</button>
            <button type="button" className="btn btn-ghost btn-sm" aria-label="Écarter ce sujet" disabled={running} onClick={() => discard(t!.id)}><Close size={14} /></button>
          </>
        );
      case "accepte":
        return (
          <>
            <button type="button" className="btn btn-primary btn-sm" disabled={running} onClick={() => produce([t!])}>Rédiger</button>
            <Link className="btn btn-ghost btn-sm" href={`/articles/nouveau?mot=${encodeURIComponent(i.keyword)}`}>Avec le plan</Link>
            <button type="button" className="btn btn-ghost btn-sm" aria-label="Remettre en idée" disabled={running} onClick={() => patch(t!.id, { status: "propose" })}><Close size={14} /></button>
          </>
        );
      case "redaction":
        return <span className="badge badge-info row gap-xxs"><Spinner size={12} />{STAGE_LABEL.redaction}</span>;
      case "echec":
        return <button type="button" className="btn btn-secondary btn-sm" disabled={running} onClick={() => patch(t!.id, { status: "valide" })}>Réessayer</button>;
      case "publie":
        return <>{open}{article?.published_url && <a className="btn btn-ghost btn-sm" href={article.published_url} target="_blank" rel="noreferrer">En ligne</a>}</>;
      default:
        return open;
    }
  }

  /** Actions du menu d'une ligne, selon son statut. */
  function menuItems(i: ContentItem): ActionItem[] {
    const t = i.topic, article = i.article;
    const items: ActionItem[] = [];
    const exportsOf = (id: string): ActionItem[] => EXPORT_FORMATS.map((f, n) => ({ label: `Télécharger en ${f.label}`, href: exportUrl(id, f.id), download: true, separated: n === 0 }));
    switch (i.stage) {
      case "idee":
        items.push({ label: "Accepter", onSelect: () => patch(t!.id, { status: "valide" }) });
        break;
      case "accepte":
        items.push(
          { label: "Rédiger", disabled: running, onSelect: () => produce([t!]) },
          { label: "Rédiger avec le plan", href: `/articles/nouveau?mot=${encodeURIComponent(i.keyword)}` },
          { label: "Remettre en idée", disabled: running, onSelect: () => patch(t!.id, { status: "propose" }) },
        );
        break;
      case "redaction":
        items.push({ label: "Rédaction en cours…", disabled: true });
        break;
      case "echec":
        items.push({ label: "Réessayer", disabled: running, onSelect: () => patch(t!.id, { status: "valide" }) });
        break;
      case "relire":
        if (article) items.push({ label: "Relire l'article", href: `/articles/${article.id}` }, ...exportsOf(article.id));
        break;
      case "cms":
      case "planifie":
        if (article) items.push({ label: "Voir l'article", href: `/articles/${article.id}` }, ...exportsOf(article.id));
        break;
      case "publie":
        if (article) {
          items.push({ label: "Voir l'article", href: `/articles/${article.id}` });
          if (article.published_url) items.push({ label: "Voir en ligne", href: article.published_url, external: true });
          items.push(...exportsOf(article.id));
        }
        break;
    }
    items.unshift({ label: "Détails", onSelect: () => setSelectedKey(i.key) });
    if (t && (i.stage === "idee" || i.stage === "accepte" || i.stage === "echec")) {
      items.push({ label: "Écarter ce sujet", danger: true, separated: true, disabled: running, onSelect: () => discard(t.id) });
    }
    return items;
  }

  const stageBadge = (i: ContentItem) => i.stage === "redaction" ? null : <span className={STAGE_BADGE[i.stage]}>{STAGE_LABEL[i.stage]}</span>;
  const hint = (i: ContentItem) => (
    <>
      <div className="hint">« {i.keyword} »{i.topic?.reason ? ` · ${i.topic.reason}` : ""}</div>
      {i.stage === "echec" && i.topic && errors[i.topic.id] && <div className="hint text-error">Erreur : {errors[i.topic.id]}</div>}
    </>
  );

  // Calendrier : les contenus filtrés, rangés par jour ; ceux sans date sous la grille
  const byDay = useMemo(() => {
    const map = new Map<string, ContentItem[]>();
    for (const i of rows) if (i.plannedFor) map.set(i.plannedFor, [...(map.get(i.plannedFor) ?? []), i]);
    return map;
  }, [rows]);
  const undated = rows.filter((i) => !i.plannedFor);
  const todayIso = new Date().toLocaleDateString("sv-SE");
  const monthTitle = new Intl.DateTimeFormat(intlTag(locale), { month: "long", year: "numeric" }).format(new Date(month.y, month.m, 1));
  const shiftMonth = (by: number) => setMonth(({ y, m }) => { const d = new Date(y, m + by, 1); return { y: d.getFullYear(), m: d.getMonth() }; });

  // Panneau de détails
  const selected = items.find((i) => i.key === selectedKey) ?? null;
  const detail = (i: ContentItem) => {
    const t = i.topic, a = i.article;
    return (
      <>
        <div className="row wrap gap-xs items-center">{stageBadge(i) ?? <span className="badge badge-info row gap-xxs"><Spinner size={12} />{STAGE_LABEL.redaction}</span>}{a?.seo_score != null && <span className={scoreBadge(a.seo_score)}>Score SEO {a.seo_score}</span>}</div>
        <dl className="content-detail">
          <dt>Mot-clé</dt><dd>« {i.keyword} »</dd>
          {t && <><dt>Intention</dt><dd>{INTENT_LABEL[t.intent as Intent]?.label} <span className="hint">· {INTENT_LABEL[t.intent as Intent]?.desc}</span></dd></>}
          {t?.reason && <><dt>Pourquoi ce sujet</dt><dd>{t.reason}</dd></>}
          {t && (
            <>
              <dt><label htmlFor="dr-date">Date prévue</label></dt>
              <dd><input id="dr-date" type="date" className="input input-auto" value={i.plannedFor ?? ""} onChange={(e) => patch(t.id, { planned_for: e.target.value || null })} /></dd>
            </>
          )}
          {a && <><dt>Article</dt><dd>{formatNumber(a.word_count, locale)} {locale === "en" ? "words" : "mots"} · {locale === "en" ? "updated" : "modifié le"} {formatDate(a.updated_at, locale)}</dd></>}
          {a?.published_url && <><dt>Adresse</dt><dd><a href={a.published_url} target="_blank" rel="noreferrer">{a.published_url}</a></dd></>}
        </dl>
        {i.stage === "echec" && t && errors[t.id] && <p className="alert alert-error" role="alert">Erreur : {errors[t.id]}</p>}
        <div className="row wrap gap-xs">{actions(i)}</div>
      </>
    );
  };

  return (
    <>
      <header className="stack gap-xs">
        <p className="eyebrow">Contenu</p>
        <h1 className="page-title">Quoi publier, et quand.</h1>
        <p className="muted fs-m measure-640">Partez de vos mots-clés, acceptez les sujets proposés, puis suivez chaque article du calendrier jusqu’à la mise en ligne. Rien n’est écrit ni publié sans votre accord.</p>
      </header>

      {missingTable && <div className="alert alert-warn" role="alert">La table de stratégie n’existe pas encore. Exécutez la migration <code>0004_strategie.sql</code> dans Supabase.</div>}

      <div role="tablist" aria-label="Sections du contenu" className="tabs">
        {([["sujets", "Proposer des sujets"], ["contenus", `Contenus (${items.length})`], ["regles", "Règles SEO"]] as const).map(([id, label]) => (
          <button key={id} role="tab" type="button" id={`tab-${id}`} aria-controls={`panel-${id}`} className="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {tab === "sujets" && (
      <section role="tabpanel" id="panel-sujets" aria-labelledby="tab-sujets" className="card card-pad stack gap-s">
        <div className="field">
          <label className="label" htmlFor="sk">Mots-clés du site <span className="hint">{hasGsc ? "Search Console connectée : les occasions de votre site seront ajoutées." : "Connectez Search Console pour des suggestions basées sur vos données."}</span></label>
          <TagInput id="sk" value={p.keywords} onChange={(v) => update("keywords", v)} placeholder="par exemple : créer une boutique shopify" />
          <span className="hint">Ces mots-clés servent aux sujets proposés et sont rappelés à chaque article. {saveState === "saving" ? "Enregistrement…" : saveState === "error" ? "Échec de l’enregistrement." : ""}</span>
        </div>
        <div className="row wrap gap-s items-center justify-between">
          <p className="hint">Rythme du site : {perWeek} article{perWeek > 1 ? "s" : ""} par semaine, sur {weeks} semaine{weeks > 1 ? "s" : ""}. <Link href={`/sites/${profileId}?onglet=publication`}>Modifier dans les paramètres du site</Link></p>
          <button type="button" className="btn btn-primary" onClick={suggest} disabled={busy}>{busy ? <Spinner size={16} /> : null}{busy ? "Tournure réfléchit…" : `Proposer ${perWeek * weeks} sujets`}</button>
        </div>
        {error && <p className="alert alert-error" role="alert">{error}</p>}
      </section>
      )}

      {tab === "contenus" && (
      <>
      <QueueBoard profileId={profileId} forceReview={p.force_review !== false} onForceReview={(value) => update("force_review", value)} />
      <section role="tabpanel" id="panel-contenus" aria-labelledby="tab-contenus" className="card stack gap-0">
        <div className="row wrap justify-between gap-sm row-divider">
          <div className="stack gap-xxs">
            <h2 className="fs-m">Contenus de {p.name}</h2>
            <span className="hint">{items.length} contenu{items.length > 1 ? "s" : ""} · {accepted.length} accepté{accepted.length > 1 ? "s" : ""} · {cms ? `envoi vers ${cmsName}` : "aucun site connecté"}</span>
          </div>
          <div className="row wrap gap-xs">
            {proposed.length > 0 && <button type="button" className="btn btn-secondary btn-sm" onClick={validateAll} disabled={running}><Check size={14} />Tout accepter</button>}
            {running
              ? <button type="button" className="btn btn-secondary btn-sm" onClick={stopProduction}><Spinner size={14} />Rédaction {progress.done + 1}/{progress.total} · Arrêter après celui-ci</button>
              : accepted.length > 0 && <button type="button" className="btn btn-primary btn-sm" onClick={() => produce(accepted)}>Rédiger les {accepted.length} sujet{accepted.length > 1 ? "s" : ""} accepté{accepted.length > 1 ? "s" : ""}</button>}
            <Link className="btn btn-secondary btn-sm" href="/articles/nouveau"><Plus size={14} />Nouvel article</Link>
          </div>
        </div>

        {sendNotice && (
          <div className="content-alert-inset">
            <Notice kind="error" detail={sendNotice} onClose={() => setSendNotice(null)}><strong>L’envoi vers le site a échoué pour certains articles</strong><span>{sendNotice}</span></Notice>
          </div>
        )}
        {ready.length > 0 && (
          <div className="alert alert-info gap-xs content-alert-inset">
            <span><strong>{ready.length} article{ready.length > 1 ? "s" : ""} prêt{ready.length > 1 ? "s" : ""}.</strong> Relisez-les, puis envoyez-les {cms ? `vers ${cmsName}` : "sur votre site"}, datés selon ce calendrier.</span>
            {cms ? (
              <div className="row wrap gap-sm">
                <button type="button" className="btn btn-primary btn-sm" onClick={sendAll} disabled={sending || running}>{sending ? <Spinner size={14} /> : null}Envoyer vers {cmsName}</button>
                <span className="hint">
                  {cms === "wordpress"
                    ? (autoPublish ? "Publication automatique à la date prévue (réglée dans les paramètres du site)." : "Brouillon daté, à valider dans WordPress. La publication automatique se règle dans les paramètres du site.")
                    : "Sanity : les articles arrivent en brouillon, à publier dans Sanity Studio."}
                </span>
              </div>
            ) : <Link className="btn btn-secondary btn-sm self-start" href="/connexions">Connecter un site</Link>}
          </div>
        )}
        {(running || (accepted.length > 0 && credits !== null)) && (
          <p className={`alert ${credits !== null && accepted.length > credits ? "alert-warn" : "alert-info"} content-alert-inset`}>
            {running ? "La rédaction continue si vous changez de page, mais pas si vous fermez l’onglet (environ une minute par article)." : ""}
            {credits !== null
              ? `${running ? " " : ""}Chaque article utilise 1 crédit : il vous en reste ${credits}.${accepted.length > credits ? " La rédaction s’arrêtera quand il n’y en aura plus." : ""}`
              : ""}
          </p>
        )}

        <div className="row wrap justify-between gap-sm row-divider">
          <div role="group" aria-label="Statut" className="row wrap gap-xs">
            {filters.map((f) => (
              <button key={f.id} type="button" className="chip" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label} <span className="hint">{count(f.id)}</span></button>
            ))}
          </div>
          <div className="row wrap gap-xs">
            <label className="sr-only" htmlFor="cq">Rechercher</label>
            <input id="cq" className="input content-search" type="search" placeholder="Titre ou mot-clé" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="seg" role="group" aria-label="Affichage">
              <button type="button" aria-pressed={view === "liste"} onClick={() => setView("liste")}>Liste</button>
              <button type="button" aria-pressed={view === "calendrier"} onClick={() => setView("calendrier")}>Calendrier</button>
            </div>
          </div>
        </div>

        {rows.length === 0 && view === "liste" ? (
          <p className="muted p-m">{items.length ? "Aucun contenu ne correspond." : "Rien pour l’instant. Renseignez vos mots-clés puis proposez des sujets, ou ajoutez un mot-clé à la main."}</p>
        ) : view === "liste" ? (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Date</th><th>Sujet</th><th>Intention</th><th>Statut</th>{showScore && <th className="num">Score</th>}<th className="text-right">{ideasOnly ? <span className="sr-only">Accepter ou refuser</span> : "Actions"}</th></tr></thead>
              <tbody>
                {rows.map((i) => (
                  <tr key={i.key} className={i.stage === "idee" ? "content-draft" : undefined}>
                    <td className="nowrap">
                      {i.topic ? (
                        <>
                          <label className="sr-only" htmlFor={`d-${i.topic.id}`}>Date prévue</label>
                          <input id={`d-${i.topic.id}`} type="date" className="input input-auto" value={i.plannedFor ?? ""} onChange={(e) => patch(i.topic!.id, { planned_for: e.target.value || null })} />
                          <div className="hint mt-xxs">{dateLabel(i.plannedFor, locale)}</div>
                        </>
                      ) : <span className="hint">–</span>}
                    </td>
                    <td><button type="button" className="content-title-button" onClick={() => setSelectedKey(i.key)}>{i.title}</button>{hint(i)}</td>
                    <td className="nowrap">{i.topic ? INTENT_LABEL[i.topic.intent as Intent]?.label : ""}</td>
                    <td className="nowrap">{stageBadge(i)}</td>
                    {showScore && <td className="num">{i.article?.seo_score != null ? <span className={scoreBadge(i.article.seo_score)}>{i.article.seo_score}</span> : <span className="hint">–</span>}</td>}
                    <td className="nowrap text-right">
                      {ideasOnly && i.topic ? (
                        <div className="row gap-xxs justify-end">
                          <button type="button" className="icon-btn" aria-label={`Accepter « ${i.title} »`} title="Accepter" onClick={() => patch(i.topic!.id, { status: "valide" })}><Check /></button>
                          <button type="button" className="icon-btn" aria-label={`Refuser « ${i.title} »`} title="Refuser" disabled={running} onClick={() => discard(i.topic!.id)}><Close /></button>
                        </div>
                      ) : <ActionMenu label={`Actions pour ${i.title}`} items={menuItems(i)} />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="stack gap-0">
            <div className="content-cal stack gap-s">
              <div className="row wrap justify-between items-center gap-sm">
                <h3 className="fs-m content-cal-title" aria-live="polite">{monthTitle}</h3>
                <div className="row gap-xs">
                  <button type="button" className="btn btn-secondary btn-sm" aria-label="Mois précédent" onClick={() => shiftMonth(-1)}>←</button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => { const n = new Date(); setMonth({ y: n.getFullYear(), m: n.getMonth() }); }}>Aujourd’hui</button>
                  <button type="button" className="btn btn-secondary btn-sm" aria-label="Mois suivant" onClick={() => shiftMonth(1)}>→</button>
                </div>
              </div>
              <div className="content-cal-grid" role="grid" aria-label={monthTitle}>
                {WEEKDAYS.map((d) => <div key={d} role="columnheader" className="content-cal-head hint">{d}</div>)}
                {monthGrid(month.y, month.m).flat().map((day) => (
                  <div key={day.iso} role="gridcell" className={`content-cal-day${day.inMonth ? "" : " is-out"}`} aria-current={day.iso === todayIso ? "date" : undefined}>
                    <span className="content-cal-num">{Number(day.iso.slice(8))}</span>
                    {(byDay.get(day.iso) ?? []).map((i) => (
                      <button key={i.key} type="button" className="content-cal-chip" data-stage={i.stage} title={`${i.title} · ${STAGE_LABEL[i.stage]}`} aria-label={`${i.title}, ${STAGE_LABEL[i.stage]}`} onClick={() => setSelectedKey(i.key)}>{i.title}</button>
                    ))}
                  </div>
                ))}
              </div>
            </div>
            {undated.length > 0 && (
              <div className="content-undated stack gap-xs">
                <h3 className="fs-s fw-bold">Sans date ({undated.length})</h3>
                <div className="row wrap gap-xs">
                  {undated.map((i) => <button key={i.key} type="button" className="content-cal-chip content-undated-chip" data-stage={i.stage} onClick={() => setSelectedKey(i.key)}>{i.title}</button>)}
                </div>
              </div>
            )}
          </div>
        )}

        <form className="row wrap gap-xs row-divider-top" onSubmit={addManual}>
          <label className="sr-only" htmlFor="mm">Ajouter un sujet</label>
          <input id="mm" className="input grow content-add-input" placeholder="Ajouter un sujet à la main (mot-clé)" value={manual} onChange={(e) => setManual(e.target.value)} />
          <button className="btn btn-secondary btn-sm" type="submit"><Plus size={14} />Ajouter</button>
        </form>
      </section>
      </>
      )}

      {tab === "regles" && <SeoRules p={p} update={update} saveState={saveState} />}

      <Drawer open={!!selected} onClose={() => setSelectedKey(null)} title={selected?.title ?? ""}>{selected && detail(selected)}</Drawer>
    </>
  );
}
