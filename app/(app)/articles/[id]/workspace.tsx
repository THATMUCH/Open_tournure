"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { RichEditor } from "@/components/organisms/rich-editor";
import { SeoPanel } from "@/components/organisms/seo-panel";
import { CoverageAside } from "@/components/organisms/coverage-panel/use-coverage";
import { GeoPanel } from "@/components/organisms/geo-panel/geo-panel";
import { JsonLdPanel } from "@/components/organisms/jsonld-panel/jsonld-panel";
import { RefreshList } from "@/components/organisms/refresh-list/refresh-list";
import { ArticleSpend } from "@/components/organisms/spend-panel/spend-panel";
import { geoReport } from "@/lib/geo";
import { SuggestLinks } from "@/components/organisms/site-index/site-index";
import { Spinner } from "@/components/atoms/icons";
import { ActionMenu } from "@/components/molecules/action-menu";
import { Notice } from "@/components/molecules/notice";
import { useToast } from "@/components/molecules/toast";
import { CoverImage } from "./cover-image";
import { SocialPosts } from "./social-posts";
import { EXPORT_FORMATS, exportUrl } from "@/lib/export-formats";
import { insertImageAfterSection, removeImage } from "@/lib/article-images";
import { renderMarkdown } from "@/lib/markdown";
import { useLocale } from "next-intl";
import { contentLanguage } from "@/lib/content-language";
import { intlTag } from "@/i18n/config";
import { analyse, countWords, plainText } from "@/lib/seo";
import { useSession } from "@/lib/stores/session-store";
import { STATUS_LABEL, preferredCms, type Article, type ArticleImage, type ArticleStatus, type BrandProfile, type SocialPost } from "@/lib/types";
import "./workspace.css";

export function ArticleWorkspace({ initial, profile, images, imagesLeft, imagesReady, socialPosts, socialReady }: { initial: Article; profile: BrandProfile; images: ArticleImage[]; imagesLeft: number | null; imagesReady: boolean; socialPosts: SocialPost[]; socialReady: boolean }) {
  const cms = preferredCms(useSession((s) => s.cms[profile.id]));
  const cachedTerms = useSession((s) => s.wpTerms[profile.id]);
  const setWpTerms = useSession((s) => s.setWpTerms);
  const hasWordpress = cms === "wordpress";
  const router = useRouter();
  const locale = useLocale();
  const [a, setA] = useState(initial);
  const [mode, setMode] = useState<"apercu" | "modifier">("apercu");
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">("saved");
  const [rewriting, setRewriting] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const { toast } = useToast();
  const terms = cachedTerms ?? null;
  const [termsError, setTermsError] = useState("");
  const [selCats, setSelCats] = useState<number[]>([]);
  const [selTags, setSelTags] = useState<number[]>([]);
  const [newTags, setNewTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [coverPreview, setCoverPreview] = useState<{ url: string; alt: string } | null>(() => { const c = images.find((i) => i.kind === "cover" && i.selected); return c?.url ? { url: c.url, alt: c.alt } : null; });
  const [pubDate, setPubDate] = useState("");
  // Erreur ou réserve de l'envoi vers le site : reste affichée jusqu'à ce qu'on la ferme
  const [notice, setNotice] = useState<{ kind: "error" | "warn"; text: string; detail?: string } | null>(null);
  // Sanity : catégorie, auteur… à choisir pour cet article
  const [sanityChoices, setSanityChoices] = useState<{ name: string; type: "reference" | "string"; options: { value: string; label: string }[] }[]>([]);
  const [sanityPick, setSanityPick] = useState<Record<string, { type: "reference" | "string"; value: string }>>({});
  const [schedule, setSchedule] = useState(false);
  const pending = useRef<Partial<Article>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const geoView = useMemo(
    () => geoReport(a.content_md, contentLanguage(profile.content_language), { keyword: a.keyword, author: profile.author?.name }),
    [a.content_md, a.keyword, profile.content_language, profile.author?.name],
  );

  const report = useMemo(
    () => analyse({ markdown: a.content_md, keyword: a.keyword, targetLength: a.target_length, metaTitle: a.meta_title ?? "", metaDescription: a.meta_description ?? "", avoided: profile.words_avoided, language: contentLanguage(profile.content_language), locale }),
    [a.content_md, a.keyword, a.target_length, a.meta_title, a.meta_description, profile.words_avoided, profile.content_language, locale],
  );

  function patch(fields: Partial<Article>) {
    setA((x) => ({ ...x, ...fields }));
    pending.current = { ...pending.current, ...fields };
    setSaveState("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(save, 800);
  }

  // Les images s'insèrent l'une après l'autre : on part toujours du texte le plus récent
  const contentRef = useRef(a.content_md);
  contentRef.current = a.content_md;
  function editContent(fn: (md: string) => string) {
    const next = fn(contentRef.current);
    contentRef.current = next;
    patch({ content_md: next });
  }

  async function save() {
    const body = pending.current;
    pending.current = {};
    if (!Object.keys(body).length) return;
    if (body.content_md !== undefined) body.word_count = countWords(plainText(body.content_md));
    const res = await fetch(`/api/articles/${a.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    setSaveState(res.ok ? "saved" : "error");
  }

  // Le score est enregistré avec l'article pour la bibliothèque
  useEffect(() => {
    if (report.score !== a.seo_score) {
      const t = setTimeout(() => patch({ seo_score: report.score }), 1500);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [report.score]);

  useEffect(() => {
    if (!hasWordpress || cachedTerms) return;
    fetch(`/api/articles/${initial.id}/termes`).then(async (r) => {
      const d = await r.json();
      if (r.ok) setWpTerms(profile.id, d); else setTermsError(d.error ?? "Lecture impossible");
    }).catch(() => setTermsError("Lecture impossible"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasWordpress, initial.id, !!cachedTerms]);

  useEffect(() => {
    if (cms !== "sanity") return;
    fetch(`/api/articles/${initial.id}/sanity-options`).then(async (r) => {
      const d = await r.json().catch(() => ({}));
      if (r.ok) setSanityChoices(d.choices ?? []);
    }).catch(() => undefined);
  }, [cms, initial.id]);

  function addTag() {
    const name = tagInput.trim().replace(/,$/, "").trim();
    setTagInput("");
    if (!name) return;
    const existing = terms?.tags.find((t) => t.name.toLowerCase() === name.toLowerCase());
    if (existing) { setSelTags((x) => (x.includes(existing.id) ? x : [...x, existing.id])); return; }
    setNewTags((x) => (x.some((t) => t.toLowerCase() === name.toLowerCase()) ? x : [...x, name]));
  }

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  async function rewrite(excerpt: string) {
    setRewriting(excerpt);
    const md = a.content_md;
    // Retrouve le paragraphe contenant le passage
    const paragraphs = md.split(/\n{2,}/);
    const pIndex = paragraphs.findIndex((p) => plainText(p).includes(excerpt.slice(0, 40)));
    const context = pIndex >= 0 ? paragraphs[pIndex] : "";
    const res = await fetch("/api/articles/reecrire", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile_id: profile.id, passage: excerpt, context }) });
    const data = await res.json();
    setRewriting(null);
    if (!res.ok) { toast(data.error ?? "Réécriture impossible"); return; }
    if (md.includes(excerpt)) {
      patch({ content_md: md.replace(excerpt, data.text) });
    } else if (pIndex >= 0) {
      const plain = plainText(paragraphs[pIndex]);
      paragraphs[pIndex] = plain.replace(excerpt, data.text);
      patch({ content_md: paragraphs.join("\n\n") });
    } else { toast("Passage introuvable, modifiez-le à la main."); return; }
    toast("Passage réécrit dans le ton de la marque.");
  }

  async function publish() {
    setPublishing(true);
    const res = await fetch(`/api/articles/${a.id}/publier`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ categories: selCats, tags: selTags, new_tags: newTags, date: pubDate || undefined, ...(cms === "sanity" && Object.keys(sanityPick).length ? { sanity: sanityPick } : {}), schedule: schedule && hasWordpress, ...(pubDate ? { status: "draft" } : {}) }) });
    const data = await res.json().catch(() => ({ error: `Le serveur n'a pas répondu (HTTP ${res.status}).` }));
    setPublishing(false);
    if (!res.ok || data.error) {
      setNotice({ kind: "error", text: data.error ?? "L'envoi vers le site a échoué.", detail: `${new Date().toISOString()} · article ${a.id} · ${cms ?? "?"} · ${data.error ?? `HTTP ${res.status}`}` });
      return;
    }
    if (newTags.length) setWpTerms(profile.id, null); // de nouvelles étiquettes existent maintenant sur le site
    setA((x) => ({ ...x, published_url: data.link, status: data.status === "publish" ? "publie" : data.status === "future" ? "planifie" : "brouillon_cms" }));
    if (data.warnings?.length) setNotice({ kind: "warn", text: `Envoyé, avec une réserve : ${data.warnings.join(" · ")}`, detail: data.warnings.join("\n") });
    const warn = data.info && !data.warnings?.length ? ` ${data.info}` : "";
    toast((data.status === "publish" ? "Article publié sur votre site." : data.status === "future" ? "Article planifié : il sera mis en ligne à la date prévue." : `Article envoyé en brouillon dans ${cms === "sanity" ? "Sanity" : "WordPress"}.`) + warn);
  }

  async function remove() {
    if (!window.confirm("Supprimer cet article ? Cette action est définitive.")) return;
    const res = await fetch(`/api/articles/${a.id}`, { method: "DELETE" });
    if (res.ok) { router.push("/contenu"); router.refresh(); }
  }

  return (
    <>
      <div className="stack gap-sm">
        <nav aria-label="Fil d'Ariane" className="hint"><Link href="/contenu">Contenu</Link> / <span title={a.title}>{a.title.length > 60 ? `${a.title.slice(0, 57)}…` : a.title}</span> · {profile.name}</nav>
        <ArticleSpend articleId={a.id} />
        <div className="row wrap justify-between gap-sm">
          <div className="row wrap gap-sm">
            <label className="sr-only" htmlFor="status">Statut</label>
            <select id="status" className="input workspace-status-select" value={a.status} onChange={(e) => patch({ status: e.target.value as ArticleStatus })}>
              {Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            <span className="hint" aria-live="polite">{saveState === "saving" ? "Enregistrement…" : saveState === "error" ? "Échec de l'enregistrement" : "Enregistré"}</span>
          </div>
          <div className="row wrap gap-xs">
            <ActionMenu label="Télécharger l'article" triggerText="Télécharger" items={EXPORT_FORMATS.map((f) => ({ label: f.label, href: exportUrl(a.id, f.id), download: true }))} />
            {cms ? (
              <button className="btn btn-primary btn-sm" onClick={publish} disabled={publishing}>{publishing ? <Spinner size={14} /> : null}{a.published_url || a.status === "brouillon_cms" ? "Mettre à jour sur" : "Envoyer vers"} {cms === "sanity" ? "Sanity" : "WordPress"}</button>
            ) : (
              <Link className="btn btn-secondary btn-sm" href="/connexions">Connecter un site</Link>
            )}
          </div>
        </div>
        {cms && (
          <div className="row wrap gap-sm">
            <label className="row gap-xs" htmlFor="pd"><span className="label">Date de mise en ligne</span>
              <input id="pd" type="date" className="input input-auto" value={pubDate} min={new Date().toISOString().slice(0, 10)} onChange={(e) => { setPubDate(e.target.value); if (!e.target.value) setSchedule(false); }} />
            </label>
            {hasWordpress && (
              <label className={`row gap-xs${pubDate ? "" : " dimmed"}`}>
                <input type="checkbox" checked={schedule} disabled={!pubDate} onChange={(e) => setSchedule(e.target.checked)} />
                Publier automatiquement à cette date
              </label>
            )}
            <span className="hint">{pubDate ? (schedule ? "WordPress mettra l’article en ligne tout seul à cette date." : "L’article part en brouillon avec cette date, à valider dans votre site.") : "Sans date, l’article part selon le réglage de la connexion."}</span>
          </div>
        )}
        {notice && (
          <Notice kind={notice.kind} detail={notice.detail} onClose={() => setNotice(null)}>
            <strong>{notice.kind === "error" ? "L’envoi vers le site a échoué" : "À vérifier"}</strong>
            <span>{notice.text}</span>
          </Notice>
        )}
        {a.published_url && <p className="hint">Sur votre site : <a href={a.published_url} target="_blank" rel="noreferrer">{a.published_url}</a></p>}
      </div>

      <div className="split">
        <div className="primary stack gap-s">
        <section className="card stack" aria-label="Éditeur">
          <div className="row wrap justify-between gap-sm workspace-toolbar">
            <div className="seg" role="group" aria-label="Affichage">
              <button type="button" aria-pressed={mode === "apercu"} onClick={() => setMode("apercu")}>Aperçu</button>
              <button type="button" aria-pressed={mode === "modifier"} onClick={() => setMode("modifier")}>Modifier</button>
            </div>
            <span className="hint">{report.words.toLocaleString(intlTag(locale))} {locale === "en" ? "words" : "mots"} · {locale === "en" ? "keyword" : "mot-clé"} {locale === "en" ? `"${a.keyword}"` : `« ${a.keyword} »`}</span>
          </div>
          {mode === "apercu" ? (
            <article className="prose prose-page">
              <h1>{a.title}</h1>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {coverPreview && <img className="workspace-cover" src={coverPreview.url} alt={coverPreview.alt} />}
              <div dangerouslySetInnerHTML={{ __html: renderMarkdown(a.content_md) }} />
            </article>
          ) : (
            <div className="stack gap-s workspace-panel-body">
              <div className="field"><label className="label" htmlFor="t">Titre (H1)</label><input id="t" className="input" value={a.title} onChange={(e) => patch({ title: e.target.value })} /></div>
              <div className="field">
                <span className="label" id="md-l">Texte</span>
                <RichEditor label="Texte de l’article" value={a.content_md} onChange={(md) => { contentRef.current = md; patch({ content_md: md }); }} />
              </div>
            </div>
          )}
        </section>
        <SocialPosts articleId={a.id} hasContent={!!a.content_md.trim()} initial={socialPosts} ready={socialReady} />
        </div>

        <aside className="aside">
          <CoverImage onCover={setCoverPreview} articleId={a.id} content={a.content_md} onInsert={(h, md) => editContent((c) => insertImageAfterSection(c, h, md))} onRemoveFromText={(url) => editContent((c) => removeImage(c, url))} initial={images} imagesLeft={imagesLeft} ready={imagesReady} styleSet={!!profile.image_style?.style} profileId={profile.id} />
          <SeoPanel report={report} target={a.target_length} onRewrite={rewrite} rewriting={rewriting} />
          <GeoPanel report={geoView} />
          <JsonLdPanel title={a.title} description={a.meta_description} markdown={a.content_md} language={contentLanguage(profile.content_language)} keyword={a.keyword} url={a.published_url} author={profile.author} />
          <RefreshList profileId={profile.id} />
          <SuggestLinks profileId={profile.id} keyword={a.keyword} markdown={a.content_md} onApply={(markdown) => editContent(() => markdown)} />
          <CoverageAside
            markdown={a.content_md}
            keyword={a.keyword}
            profileId={profile.id}
            language={contentLanguage(profile.content_language)}
            onApply={(markdown) => editContent(() => markdown)}
          />
          <div className="card card-pad stack gap-s">
            <h2 className="fs-m">Balises meta</h2>
            <div className="field">
              <label className="label" htmlFor="mt">Title <span className={`hint${(a.meta_title ?? "").length > 60 ? " text-warning" : ""}`}>{(a.meta_title ?? "").length} / 60</span></label>
              <input id="mt" className="input" value={a.meta_title ?? ""} onChange={(e) => patch({ meta_title: e.target.value })} />
            </div>
            <div className="field">
              <label className="label" htmlFor="mdsc">Description <span className={`hint${(a.meta_description ?? "").length > 155 ? " text-warning" : ""}`}>{(a.meta_description ?? "").length} / 155</span></label>
              <textarea id="mdsc" className="input" rows={4} value={a.meta_description ?? ""} onChange={(e) => patch({ meta_description: e.target.value })} />
            </div>
          </div>
          {cms === "sanity" && sanityChoices.some((c) => c.options.length > 0) && (
            <div className="card card-pad stack gap-s">
              <h2 className="fs-m">Champs Sanity</h2>
              {sanityChoices.filter((c) => c.options.length > 0).map((c) => (
                <div className="field" key={c.name}>
                  <label className="label" htmlFor={`sn-${c.name}`}>{c.name}</label>
                  <select id={`sn-${c.name}`} className="input" value={sanityPick[c.name]?.value ?? ""} onChange={(e) => setSanityPick((p) => { const n = { ...p }; if (e.target.value) n[c.name] = { type: c.type, value: e.target.value }; else delete n[c.name]; return n; })}>
                    <option value="">Ne pas modifier</option>
                    {c.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
              ))}
              <p className="hint">Lues dans votre Sanity et envoyées avec l’article. Sans choix, le champ n’est pas modifié.</p>
            </div>
          )}
          {hasWordpress && (
            <div className="card card-pad stack gap-s">
              <h2 className="fs-m">Catégories et étiquettes</h2>
              {termsError ? <p className="hint">{termsError}</p> : !terms ? <p className="hint">Chargement depuis WordPress…</p> : (
                <>
                  <fieldset className="stack gap-xxs fieldset-reset">
                    <legend className="label">Catégories</legend>
                    {terms.categories.length === 0 && <p className="hint">Aucune catégorie sur le site.</p>}
                    {terms.categories.map((c) => (
                      <label key={c.id} className="row gap-xs">
                        <input type="checkbox" checked={selCats.includes(c.id)} onChange={(e) => setSelCats((x) => (e.target.checked ? [...x, c.id] : x.filter((i) => i !== c.id)))} />
                        {c.name}
                      </label>
                    ))}
                  </fieldset>
                  <div className="field">
                    <label className="label" htmlFor="tg">Étiquettes <span className="hint">Entrée pour ajouter</span></label>
                    <input id="tg" className="input" list="wp-tags" value={tagInput} placeholder="Choisir ou créer une étiquette"
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(); } }}
                      onBlur={addTag} />
                    <datalist id="wp-tags">{terms.tags.map((t) => <option key={t.id} value={t.name} />)}</datalist>
                    <div className="row wrap gap-xxs">
                      {selTags.map((id) => (
                        <span key={id} className="tag">{terms.tags.find((t) => t.id === id)?.name}
                          <button type="button" aria-label="Retirer" onClick={() => setSelTags((x) => x.filter((i) => i !== id))}>×</button></span>
                      ))}
                      {newTags.map((n) => (
                        <span key={n} className="tag">{n} <span className="hint">(nouvelle)</span>
                          <button type="button" aria-label="Retirer" onClick={() => setNewTags((x) => x.filter((t) => t !== n))}>×</button></span>
                      ))}
                    </div>
                  </div>
                  <p className="hint">Envoyées à WordPress avec l’article. Sans sélection, WordPress garde ses valeurs actuelles.</p>
                </>
              )}
            </div>
          )}
          <button type="button" className="btn btn-danger btn-sm self-start" onClick={remove}>Supprimer l’article</button>
        </aside>
      </div>
    </>
  );
}
