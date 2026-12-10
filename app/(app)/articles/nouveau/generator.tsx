"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Down, Grip, Plus, Spinner, Trash, Up } from "@/components/atoms/icons";
import { SeoPanel } from "@/components/organisms/seo-panel";
import { FactsPanel } from "@/components/organisms/facts-panel/facts-panel";
import { GeoPanel } from "@/components/organisms/geo-panel/geo-panel";
import { SerpBriefPanel } from "@/components/organisms/serp-brief/serp-brief";
import { CannibalNotice } from "@/components/organisms/cannibal-notice/cannibal-notice";
import { CoverageAside } from "@/components/organisms/coverage-panel/use-coverage";
import { renderMarkdown } from "@/lib/markdown";
import { useLocale, useTranslations } from "next-intl";
import { contentLanguage } from "@/lib/content-language";
import { intlTag } from "@/i18n/config";
import { quotaMessage } from "@/lib/credits";
import { analyse } from "@/lib/seo";
import type { Fact } from "@/lib/facts";
import { contentTypeTemplate, contentTypes, suggestContentType, type ContentType } from "@/lib/content-types";
import { geoReport } from "@/lib/geo";
import type { SerpBrief } from "@/lib/serp";
import { nextRowId, useGeneratorStore } from "@/lib/stores/generator-store";
import { selectCreditsLeft, useSession } from "@/lib/stores/session-store";
import { INTENT_LABEL, type Intent } from "@/lib/types";
import "./generator.css";
import { ProgressBar } from "@/components/atoms/progress-bar";

export type BlockedReason = "quota";

export function Generator({ initialKeyword, blockedReason = null }: { initialKeyword?: string; blockedReason?: BlockedReason | null }) {
  const profiles = useSession((s) => s.profiles);
  const activeProfileId = useSession((s) => s.activeProfileId);
  const router = useRouter();
  const locale = useLocale();
  const tTypes = useTranslations("contentTypes");
  const creditsLeft = useSession(selectCreditsLeft);
  const setCreditsLeft = useSession((s) => s.setCreditsLeft);
  const { step, keyword, length, intent, busy, error, title, rows, subtopics, questions, meta, content, streaming, articleId, serp, facts, geo, contentType } = useGeneratorStore();
  const [serpLoading, setSerpLoading] = useState(false);
  const [serpError, setSerpError] = useState("");
  const { patch, updateRows } = useGeneratorStore.getState();
  // Le site actif est celui de la barre latérale
  const profileId = profiles.find((p) => p.id === activeProfileId)?.id ?? profiles[0].id;
  const profile = profiles.find((p) => p.id === profileId)!;
  const [dragId, setDragId] = useState<number | null>(null);
  const [overId, setOverId] = useState<number | null>(null);

  // Arrivée sur la page : un lien (?mot=) ou un article terminé repart de zéro,
  // un brouillon ou une rédaction en cours est conservé.
  useEffect(() => {
    const g = useGeneratorStore.getState();
    if (initialKeyword || (g.articleId && !g.streaming)) g.reset({ keyword: initialKeyword ?? "", length: profile.default_length });
    else if (!g.keyword && !g.rows.length) g.patch({ length: profile.default_length });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Changer de site dans la barre latérale repart d'un brouillon vierge (sauf rédaction en cours)
  const lastProfileId = useRef(profileId);
  useEffect(() => {
    if (lastProfileId.current === profileId) return;
    lastProfileId.current = profileId;
    const g = useGeneratorStore.getState();
    if (!g.streaming) g.reset({ length: profile.default_length });
  }, [profileId, profile.default_length]);

  useEffect(() => {
    if (step !== 2 || facts.length || !keyword.trim()) return;
    let cancelled = false;
    void fetch("/api/articles/faits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile_id: profileId, keyword, language: contentLanguage(profile.content_language) }),
    }).then(async (res) => {
      if (!res.ok || cancelled) return;
      const data = (await res.json()) as { facts?: Fact[] };
      if (!cancelled && data.facts?.length) patch({ facts: data.facts });
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [step, keyword, facts.length, profileId, profile.content_language, patch]);

  const geoView = useMemo(
    () => geoReport(content, contentLanguage(profile.content_language), { keyword, contentType }),
    [content, keyword, contentType, profile.content_language],
  );

  const report = useMemo(
    () => analyse({ markdown: content, keyword, targetLength: length, metaTitle: meta.title, metaDescription: meta.description, avoided: profile.words_avoided, language: contentLanguage(profile.content_language), locale }),
    [content, keyword, length, meta, profile.words_avoided, profile.content_language, locale],
  );

  async function loadSerp() {
    if (!keyword.trim()) return;
    setSerpLoading(true);
    setSerpError("");
    try {
      const res = await fetch("/api/articles/serp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile_id: profileId, keyword, language: contentLanguage(profile.content_language) }),
      });
      const data = (await res.json()) as SerpBrief & { error?: string };
      if (!res.ok || data.error) throw new Error(data.error ?? "SERP");
      patch({ serp: data });
    } catch (err) {
      setSerpError(err instanceof Error ? err.message : "SERP");
    } finally {
      setSerpLoading(false);
    }
  }

  async function proposePlan(e?: React.FormEvent) {
    e?.preventDefault();
    if (!useGeneratorStore.getState().serp) await loadSerp();
    void useGeneratorStore.getState().proposePlan({ profileId });
  }
  const write = () => useGeneratorStore.getState().write({ profileId, language: contentLanguage(profile.content_language), onCreditsLeft: setCreditsLeft, onFinish: () => router.refresh() });

  // Plan : édition
  const move = (from: number, to: number) => updateRows((r) => {
    if (to < 0 || to >= r.length) return r;
    const a = [...r]; const [x] = a.splice(from, 1); a.splice(to, 0, x); return a;
  });
  const addRow = (level: 2 | 3, text: string) => updateRows((r) => [...r, { id: nextRowId(), level, text }]);
  const insertBeforeFaq = (text: string) => updateRows((r) => {
    const i = r.findIndex((x) => /questions fréquentes|faq/i.test(x.text));
    const a = [...r]; a.splice(i === -1 ? a.length : i, 0, { id: nextRowId(), level: 2, text }); return a;
  });
  const inPlan = (t: string) => rows.some((r) => r.text.toLowerCase() === t.toLowerCase());
  const pct = profile.completeness;

  if (blockedReason && step === 1 && !streaming && !articleId && !content) {
    return (
      <div className="card empty">
        <h1 className="fs-xl">Quota d’articles atteint.</h1>
        <p className="muted">{quotaMessage("credit", blockedReason)}</p>
        <Link className="btn btn-primary" href="/tableau-de-bord">Retour au tableau de bord</Link>
      </div>
    );
  }

  return (
    <>
      <ol aria-label="Étapes" className="row wrap gap-xs generator-steps">
        {["Mot-clé et options", "Plan", "Rédaction"].map((l, i) => {
          const n = i + 1; const on = step === n; const done = step > n;
          return (
            <li key={l} className="row gap-xs">
              <span aria-current={on ? "step" : undefined} className="row gap-xs generator-step">
                <span aria-hidden className={`generator-step-dot${on ? " is-on" : done ? " is-done" : ""}`}>{done ? <Check size={14} /> : n}</span>
                {l}
              </span>
              {n < 3 && <span className="generator-step-line" aria-hidden />}
            </li>
          );
        })}
        <li className="generator-steps-end">
          <span className="badge badge-neutral">
            {creditsLeft !== null
              ? `${creditsLeft} article${creditsLeft > 1 ? "s" : ""} restant${creditsLeft > 1 ? "s" : ""}`
              : "Accès illimité"}
          </span>
        </li>
      </ol>

      {error && <p className="alert alert-error" role="alert">{error}</p>}
      <CannibalNotice profileId={profileId} keyword={keyword} markdown={content} />

      {step === 1 && (
        <div className="split reveal">
          <form onSubmit={proposePlan} className="primary card card-pad stack gap-m p-l">
            <div className="stack gap-xxs">
              <h1 className="page-title">Sur quoi écrit-on ?</h1>
              <p className="muted">Un mot-clé suffit. Tournure s’occupe du plan, vous gardez la main.</p>
            </div>
            <div className="field">
              <label className="label" htmlFor="kw">Mot-clé principal</label>
              <input id="kw" className="input fs-l generator-keyword" required value={keyword} onChange={(e) => patch({ keyword: e.target.value, serp: null })} placeholder="ex. : thé matcha bienfaits" />
              <span className="hint">Formulez-le comme vos clients le tapent dans Google.</span>
            </div>
            <div className="row wrap justify-between gap-sm">
              <span className="label" id="lg">Longueur</span>
              <div className="seg" role="group" aria-labelledby="lg">
                {[800, 1500, 2500].map((v) => <button key={v} type="button" aria-pressed={length === v} onClick={() => patch({ length: v })}>{v === 800 ? "Court" : v === 1500 ? "Standard" : "Long"}, {v.toLocaleString(intlTag(locale))} {locale === "en" ? "words" : "mots"}</button>)}
              </div>
            </div>
            <div className="field">
              <label className="label" htmlFor="ctype">{tTypes("label")}</label>
              <select id="ctype" className="input" value={contentType} onChange={(e) => {
                const next = e.target.value as ContentType;
                const template = contentTypeTemplate(next, contentLanguage(profile.content_language));
                patch({ contentType: next, length: template.length });
              }}>
                {contentTypes.map((type) => <option key={type} value={type}>{tTypes(type)}</option>)}
              </select>
              {serp && (
                <button type="button" className="btn btn-ghost btn-sm self-start" onClick={() => {
                  const next = suggestContentType(serp.results.map((r) => r.title));
                  patch({ contentType: next, length: contentTypeTemplate(next, contentLanguage(profile.content_language)).length });
                }}>{tTypes("suggested")}</button>
              )}
            </div>
            <fieldset className="stack fieldset-reset">
              <legend className="label mb-xs">Que cherche le lecteur ?</legend>
              <div className="grid-auto gap-xs grid-min-180">
                {(Object.keys(INTENT_LABEL) as Intent[]).map((k) => (
                  <label key={k} className="option">
                    <input type="radio" name="intent" checked={intent === k} onChange={() => patch({ intent: k })} />
                    <strong>{INTENT_LABEL[k].label}</strong><span className="hint">{INTENT_LABEL[k].desc}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="row wrap gap-sm">
              <button className="btn btn-primary btn-lg" disabled={busy || !keyword.trim()}>{busy ? <><Spinner />Préparation du plan…</> : "Proposer un plan"}</button>
              <Link href="/tableau-de-bord" className="btn btn-ghost btn-lg">Annuler</Link>
            </div>
          </form>
          <aside className="aside">
            <div className="card card-pad stack gap-s">
              <p className="eyebrow">Ce que Tournure sait de {profile.name}</p>
              <Info k="Ton" v={profile.tones.join(", ") || "à préciser"} />
              <Info k="Adresse" v={profile.address === "tu" ? "Tutoiement" : "Vouvoiement"} />
              <Info k="À éviter" v={profile.words_avoided.join(", ") || "rien de précisé"} />
              <Info k="Sources" v={`${profile.sources_count} source${profile.sources_count > 1 ? "s" : ""}`} />
              <Info k="Exemples" v={`${profile.examples_count} article${profile.examples_count > 1 ? "s" : ""} de référence`} />
              <div className="stack gap-xxs">
                <div className="row justify-between fs-xs"><span className="muted">Site complet</span><strong>{pct} %</strong></div>
                <ProgressBar value={pct} />
              </div>
              <Link className="fs-s fw-bold" href={`/sites/${profile.id}`}>Ajuster le site</Link>
            </div>
          </aside>
        </div>
      )}

      {step === 1 && (
        <SerpBriefPanel brief={serp} loading={serpLoading} error={serpError} onLoad={() => void loadSerp()} />
      )}

      {step === 2 && (
        <div className="split reveal">
          <section className="primary card card-pad stack gap-s p-l" aria-labelledby="plan-t">
            <div className="row wrap justify-between items-end gap-sm">
              <div className="stack gap-xxs">
                <h1 id="plan-t" className="page-title fs-xxl">Le plan proposé</h1>
                <p className="muted">Glissez les sections pour les réordonner. Rien n’est rédigé tant que vous n’avez pas validé.</p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => proposePlan()}>{busy ? <Spinner size={14} /> : null}Régénérer le plan (gratuit)</button>
            </div>
            <div className="field"><label className="label" htmlFor="h1">Titre (H1)</label><input id="h1" className="input fs-m fw-bold" value={title} onChange={(e) => patch({ title: e.target.value })} /></div>
            <ul aria-label="Sections" className="stack gap-xxs list-reset">
              {rows.map((r, i) => (
                <li
                  key={r.id}
                  className={`plan-row${overId === r.id && dragId !== r.id ? " over" : ""}${dragId === r.id ? " dragging" : ""}${r.level === 3 ? " generator-sub" : ""}`}
                  draggable
                  onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(r.id)); setDragId(r.id); }}
                  onDragOver={(e) => { e.preventDefault(); if (overId !== r.id) setOverId(r.id); }}
                  onDrop={(e) => { e.preventDefault(); const from = rows.findIndex((x) => x.id === dragId); if (from !== -1 && from !== i) move(from, from < i ? i - 1 : i); setDragId(null); setOverId(null); }}
                  onDragEnd={() => { setDragId(null); setOverId(null); }}
                >
                  <span className="generator-grip" aria-hidden><Grip /></span>
                  <button type="button" className={`level${r.level === 2 ? " h2" : ""}`} aria-label={`Niveau H${r.level}, changer`} onClick={() => updateRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, level: x.level === 2 ? 3 : 2 } : x)))}>H{r.level}</button>
                  <textarea aria-label="Intitulé de la section" rows={1} value={r.text} ref={(el) => { if (el) { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; } }} onChange={(e) => updateRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, text: e.target.value.replace(/\n/g, " ") } : x)))} />
                  <button type="button" className="icon-btn" aria-label="Monter" onClick={() => move(i, i - 1)}><Up /></button>
                  <button type="button" className="icon-btn" aria-label="Descendre" onClick={() => move(i, i + 1)}><Down /></button>
                  <button type="button" className="icon-btn" aria-label="Supprimer la section" onClick={() => updateRows((rs) => rs.filter((x) => x.id !== r.id))}><Trash /></button>
                </li>
              ))}
            </ul>
            <div className="row wrap gap-xs">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => addRow(2, "Nouvelle section")}><Plus size={14} />Ajouter un H2</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => addRow(3, "Nouvelle sous-section")}><Plus size={14} />Ajouter un H3</button>
            </div>
            <details>
              <summary className="label items-center generator-advanced-toggle">Balises meta</summary>
              <div className="stack gap-sm pt-xs">
                <div className="field"><label className="label" htmlFor="mt">Title <span className="hint">{meta.title.length} / 60</span></label><input id="mt" className="input" value={meta.title} onChange={(e) => patch({ meta: { ...meta, title: e.target.value } })} /></div>
                <div className="field"><label className="label" htmlFor="md">Description <span className="hint">{meta.description.length} / 155</span></label><textarea id="md" className="input" rows={3} value={meta.description} onChange={(e) => patch({ meta: { ...meta, description: e.target.value } })} /></div>
              </div>
            </details>
            <div className="row wrap justify-between gap-sm generator-plan-footer">
              <button type="button" className="btn btn-ghost btn-lg" onClick={() => patch({ step: 1 })}>Revenir</button>
              <button type="button" className="btn btn-primary btn-lg" disabled={!rows.length || !title.trim() || (creditsLeft !== null && creditsLeft < 1)} onClick={write}>
                {creditsLeft !== null && creditsLeft < 1 ? "Quota du mois atteint" : "Rédiger l’article"}
              </button>
            </div>
          </section>
          <aside className="aside">
            <FactsPanel facts={facts} onChange={(next) => patch({ facts: next })} />
            <SerpBriefPanel
              brief={serp}
              loading={serpLoading}
              error={serpError}
              onLoad={() => void loadSerp()}
              added={inPlan}
              onAddHeading={(text, level) => {
                if (level === 3) addRow(3, text);
                else insertBeforeFaq(text);
              }}
            />
            {subtopics.length > 0 && (
              <div className="card card-pad stack gap-sm">
                <p className="eyebrow">Sous-thèmes attendus</p>
                <p className="hint">Ce que les articles bien classés traitent habituellement sur ce sujet.</p>
                {subtopics.map((t) => (
                  <div key={t} className="row justify-between gap-xs fs-s">
                    <span>{t}</span>
                    {inPlan(t) ? <span className="badge badge-ok">Ajouté</span> : <button type="button" className="btn btn-secondary btn-sm generator-mini-btn" onClick={() => insertBeforeFaq(t)}>Ajouter</button>}
                  </div>
                ))}
              </div>
            )}
            {questions.length > 0 && (
              <div className="card card-pad stack gap-xxs">
                <p className="eyebrow mb-xxs">Questions des internautes</p>
                {questions.map((q) => (
                  <div key={q} className="row justify-between gap-xs fs-s generator-suggestion">
                    <span>{q}</span>
                    {inPlan(q) ? <Check /> : <button type="button" className="icon-btn generator-suggestion-add" aria-label={`Ajouter au plan : ${q}`} onClick={() => addRow(3, q)}><Plus /></button>}
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}

      {step === 3 && (
        <div className="split reveal">
          <section className="primary card stack" aria-label="Article">
            <div className="row wrap justify-between gap-sm generator-preview-bar">
              <span className="row hint gap-xs" aria-live="polite">
                {streaming ? <><Spinner size={14} />Rédaction en cours</> : articleId ? <><Check size={14} />Article enregistré en brouillon</> : "Rédaction arrêtée"}
              </span>
              <div className="row gap-xs">
                {streaming && <button type="button" className="btn btn-ghost btn-sm" onClick={() => useGeneratorStore.getState().abort()}>Arrêter</button>}
                {!streaming && articleId && <Link className="btn btn-primary btn-sm" href={`/articles/${articleId}`}>Relire et modifier</Link>}
              </div>
            </div>
            <article className="prose prose-page">
              <h1>{title}</h1>
              <div dangerouslySetInnerHTML={{ __html: renderMarkdown(content) }} />
              {streaming && <span className="caret" aria-hidden />}
            </article>
          </section>
          <aside className="aside">
            <SeoPanel report={report} target={length} live={streaming} />
            <FactsPanel facts={facts} onChange={(next) => patch({ facts: next })} markdown={content} />
            <GeoPanel report={geoView} enabled={geo} onToggle={(value) => patch({ geo: value })} />
            <CoverageAside
              markdown={content}
              keyword={keyword}
              profileId={profileId}
              language={contentLanguage(profile.content_language)}
              brief={serp}
              onApply={(markdown) => patch({ content: markdown })}
            />
          </aside>
        </div>
      )}
    </>
  );
}

function Info({ k, v }: { k: string; v: string }) {
  return <div className="stack"><span className="hint">{k}</span><span className="fw-bold">{v}</span></div>;
}
