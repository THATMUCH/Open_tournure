"use client";
import Link from "next/link";
import { useLocale } from "next-intl";
import { ContentLanguageField } from "@/components/molecules/content-language/content-language";
import { contentLanguage, type ContentLanguage } from "@/lib/content-language";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Spinner } from "@/components/atoms/icons";
import { ScoreRing } from "@/components/atoms/score-ring";
import { TagInput } from "@/components/molecules/tag-input";
import { writeActiveSiteCookie } from "@/lib/active-site";
import { completeness } from "@/lib/completeness";
import { useSession } from "@/lib/stores/session-store";
import type { Source, ImageStyle } from "@/lib/types";
import "./onboarding.css";
import { ProgressBar } from "@/components/atoms/progress-bar";

export const TONES = ["Chaleureux", "Sensoriel", "Pédagogique", "Expert", "Décontracté", "Institutionnel", "Rassurant", "Direct", "Poétique", "Technique"];

type Draft = {
  name: string; site_url: string; sector: string; audience: string; offers: string[]; usp: string;
  tones: string[]; address: "tu" | "vous"; content_language?: ContentLanguage; words_preferred: string[]; sample: string; image_style?: ImageStyle;
};

export function Onboarding({ locked = false, maxSites = null }: { locked?: boolean; maxSites?: number | null }) {
  const router = useRouter();
  const locale = useLocale();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pages, setPages] = useState<Source[]>([]);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [manualMode, setManualMode] = useState(false);
  const setAnalysesLeft = useSession((s) => s.setAnalysesLeft);

  async function analyse(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/profils/analyse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (res.ok && (data.analysesLeft === null || typeof data.analysesLeft === "number")) setAnalysesLeft(data.analysesLeft);
      setDraft({ ...data.suggestion, site_url: data.pages[0]?.url ?? url, offers: data.suggestion.offers ?? [], tones: (data.suggestion.tones ?? []).slice(0, 3), words_preferred: data.suggestion.words_preferred ?? [], image_style: data.image_style });
      setPages(data.pages);
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analyse impossible");
    } finally { setBusy(false); }
  }

  function manual() {
    setManualMode(true);
    setDraft({ name: "", site_url: url, sector: "", audience: "", offers: [], usp: "", tones: [], address: "vous", words_preferred: [], sample: "" });
    setStep(2);
  }

  async function create() {
    if (!draft) return;
    setBusy(true); setError("");
    const { sample: _sample, ...fields } = draft;
    void _sample;
    const res = await fetch("/api/profils", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...fields, content_language: fields.content_language ?? contentLanguage(locale), sources: pages.slice(0, 5) }) });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { setError(data.error); return; }
    // Le nouveau site devient le site actif : le serveur le relit au rafraîchissement
    writeActiveSiteCookie(data.id);
    setCreatedId(data.id);
    setStep(3);
    router.refresh();
  }

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));
  const pct = draft ? completeness({ ...draft, words_avoided: [], instructions: "", keywords: [], sources: pages.slice(0, 5), examples: [], author: {} }).pct : 0;

  if (locked && step !== 3 && !createdId && maxSites !== null) {
    return (
      <div className="card empty">
        <h1 className="fs-xl">Vous avez atteint {maxSites} sites sur {maxSites}.</h1>
        <p className="muted measure-520">Cette instance limite le nombre de sites à {maxSites}. Supprimez-en un pour en créer un autre.</p>
        <Link className="btn btn-primary" href="/sites">Voir mes sites</Link>
      </div>
    );
  }

  return (
    <div className="stack gap-m onboarding-wizard">
      <div className="stack gap-xs">
        <div className="row justify-between fs-xs" aria-live="polite">
          <span className="muted">Étape {step} sur 3</span><span className="hint">{manualMode ? "Environ 2 minutes" : "Quelques secondes"}</span>
        </div>
        <ProgressBar value={step === 1 ? (busy ? 25 : 10) : step === 2 ? 60 : 100} />
      </div>

      {step === 1 && (
        <div className="stack reveal gap-m">
          <div className="stack gap-xs">
            <p className="eyebrow">Nouveau site</p>
            <h1 className="page-title">Commençons par votre site.</h1>
            <p className="muted fs-m">Tournure lit quelques pages pour comprendre ce que vous vendez et comment vous parlez. Vous corrigerez ensuite ce qui ne vous ressemble pas.</p>
          </div>
          <form onSubmit={analyse} className="card card-pad stack gap-s p-l">
            <div className="field">
              <label className="label" htmlFor="site">Adresse de votre site</label>
              <input id="site" className="input" required placeholder="votre-site.fr" value={url} onChange={(e) => setUrl(e.target.value)} />
            </div>
            {busy && <p className="row hint gap-xs" role="status"><Spinner />Lecture de vos pages, puis écoute de votre ton…</p>}
            {error && <p className="alert alert-error" role="alert">{error}</p>}
            <div className="row wrap gap-sm">
              <button className="btn btn-primary btn-lg" disabled={busy}>Analyser mon site</button>
              <button type="button" className="btn btn-ghost" onClick={manual}>Pas de site ? Remplir à la main</button>
            </div>
          </form>
        </div>
      )}

      {step === 2 && draft && (
        <div className="stack reveal gap-m">
          <div className="stack gap-xs">
            <p className="eyebrow">{manualMode ? "Votre marque" : "Ce que nous avons compris"}</p>
            <h1 className="page-title">{manualMode ? "Décrivez votre marque." : "Est-ce bien vous ?"}</h1>
            <p className="muted">{manualMode ? "Renseignez l’essentiel. Le reste se complète plus tard, depuis le site." : "Corrigez ce qui ne va pas. Le reste se règle plus tard, depuis le site."}</p>
          </div>
          <div className="card card-pad stack gap-m p-l">
            <div className="grid-auto gap-s grid-min-240">
              <div className="field"><label className="label" htmlFor="n">Nom de la marque</label><input id="n" className="input" required value={draft.name} onChange={(e) => set("name", e.target.value)} /></div>
              <div className="field"><label className="label" htmlFor="s">Secteur</label><input id="s" className="input" value={draft.sector} onChange={(e) => set("sector", e.target.value)} /></div>
            </div>
            <div className="field"><label className="label" htmlFor="a">Vos lecteurs</label><input id="a" className="input" value={draft.audience} onChange={(e) => set("audience", e.target.value)} /></div>
            <div className="field"><span className="label">Vos offres</span><TagInput id="o" value={draft.offers} onChange={(v) => set("offers", v)} /></div>
            <fieldset className="stack gap-xs fieldset-reset">
              <legend className="label mb-xs">{manualMode ? "Le ton de votre marque" : "Le ton repéré"} <span className="hint">(trois au maximum)</span></legend>
              <div className="row wrap gap-xs">
                {TONES.map((t) => {
                  const on = draft.tones.includes(t);
                  return <button key={t} type="button" className="chip" aria-pressed={on} onClick={() => set("tones", on ? draft.tones.filter((x) => x !== t) : [...draft.tones, t].slice(-3))}>{t}</button>;
                })}
              </div>
            </fieldset>
            <div className="row wrap justify-between gap-sm">
              <span className="label" id="adr">Vous parlez à vos lecteurs en</span>
              <div className="seg" role="group" aria-labelledby="adr">
                <button type="button" aria-pressed={draft.address === "tu"} onClick={() => set("address", "tu")}>Tutoiement</button>
                <button type="button" aria-pressed={draft.address === "vous"} onClick={() => set("address", "vous")}>Vouvoiement</button>
              </div>
            </div>
            <ContentLanguageField value={draft.content_language ?? contentLanguage(locale)} onChange={(value) => set("content_language", value)} />
            {draft.sample && (
              <figure className="stack gap-xs onboarding-quote">
                <figcaption className="eyebrow">Une phrase dans ce ton</figcaption>
                <blockquote className="read fs-l onboarding-quote-text">« {draft.sample} »</blockquote>
              </figure>
            )}
            {pages.length > 0 && <p className="hint">{pages.length} page{pages.length > 1 ? "s" : ""} de votre site seront gardées comme sources de vérité.</p>}
            {error && <p className="alert alert-error" role="alert">{error}</p>}
          </div>
          <div className="row wrap gap-sm">
            <button className="btn btn-primary btn-lg" onClick={create} disabled={busy || !draft.name.trim()}>{busy ? "Création…" : "C’est bien ça"}</button>
            <button className="btn btn-ghost btn-lg" onClick={() => setStep(1)}>Revenir</button>
          </div>
        </div>
      )}

      {step === 3 && createdId && (
        <div className="stack reveal gap-m">
          <div className="row wrap gap-m">
            <ScoreRing accent value={pct} size={110} label={`Site complet à ${pct} %`} />
            <div className="stack grow gap-xs onboarding-summary">
              <p className="eyebrow">Site créé</p>
              <h1 className="fs-xxl">{draft?.name} est prêt pour un premier article.</h1>
            </div>
          </div>
          <p className="muted fs-m">{pct} %, c’est suffisant pour démarrer. Chaque élément ajouté rend le texte plus fidèle à votre marque.</p>
          <ul className="card onboarding-checklist">
            {completeness({ ...draft!, words_avoided: [], instructions: "", keywords: [], sources: pages.slice(0, 5), examples: [], author: {} }).items.slice(0, 7).map((i) => (
              <li key={i.key} className="row gap-s onboarding-checklist-item">
                <span aria-hidden className={`onboarding-dot${i.done ? " is-done" : ""}`}>{i.done ? <Check size={13} /> : null}</span>
                <span className="grow">{i.label}</span>
                <span className="hint fw-bold">{i.done ? "Fait" : `+ ${i.weight} %`}</span>
              </li>
            ))}
          </ul>
          <div className="row wrap gap-sm">
            <Link className="btn btn-primary btn-lg" href="/articles/nouveau">Générer mon premier article</Link>
            <Link className="btn btn-secondary btn-lg" href={`/sites/${createdId}`}>Compléter le site</Link>
          </div>
        </div>
      )}
    </div>
  );
}
