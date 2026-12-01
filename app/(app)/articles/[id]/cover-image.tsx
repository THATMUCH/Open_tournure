"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Spinner, Trash } from "@/components/atoms/icons";
import { sectionsOf } from "@/lib/article-images";
import { canUseInlineImages } from "@/lib/plans";
import { useSession } from "@/lib/stores/session-store";
import type { ArticleImage } from "@/lib/types";
import "./cover-image.css";

export function CoverImage({ articleId, content, onInsert, onRemoveFromText, onCover, initial, imagesLeft, ready, styleSet, profileId }: {
  articleId: string; content: string; onInsert: (heading: string, snippet: string) => void; onRemoveFromText: (url: string) => void; onCover?: (cover: { url: string; alt: string } | null) => void;
  initial: ArticleImage[]; imagesLeft: number | null; ready: boolean; styleSet: boolean; profileId: string;
}) {
  const hasContent = !!content.trim();
  const setImagesLeft = useSession((s) => s.setImagesLeft);
  const inlineAllowed = useSession((s) => canUseInlineImages(s.account?.plan));
  const [images, setImages] = useState(initial);
  const [left, setLeft] = useState(imagesLeft);
  const [instruction, setInstruction] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const covers = images.filter((i) => i.kind === "cover");
  const cover = covers.find((i) => i.selected) ?? null;
  const sections = sectionsOf(content);
  // L'aperçu de l'article montre l'image à la une, comme elle sera publiée
  useEffect(() => { onCover?.(cover?.url ? { url: cover.url, alt: cover.alt } : null); }, [cover?.id, cover?.url, cover?.alt]); // eslint-disable-line react-hooks/exhaustive-deps
  const [working, setWorking] = useState<string | null>(null);
  const [sectionError, setSectionError] = useState("");

  async function illustrate(heading: string) {
    setWorking(heading); setSectionError("");
    try {
      const res = await fetch(`/api/articles/${articleId}/images`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "inline", section: heading }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setImages((x) => [data.image, ...x]);
      setLeft(data.imagesLeft); setImagesLeft(data.imagesLeft);
      onInsert(heading, data.markdown);
      return true;
    } catch (e) {
      setSectionError(e instanceof Error ? e.message : "Génération impossible");
      return false;
    } finally { setWorking(null); }
  }

  async function illustrateAll() {
    const todo = sections.filter((s) => !s.imageUrl);
    if (!todo.length || !window.confirm(`Créer ${todo.length} image${todo.length > 1 ? "s" : ""} (une par section) ? Cela utilise ${todo.length} image${todo.length > 1 ? "s" : ""} de votre quota.`)) return;
    for (const s of todo) if (!(await illustrate(s.heading))) break;
  }

  async function removeInline(url: string) {
    const img = images.find((i) => i.url === url);
    if (!window.confirm("Retirer cette image du texte ? Elle ne sera pas remboursée sur votre quota.")) return;
    onRemoveFromText(url);
    if (img) { setImages((x) => x.filter((i) => i.id !== img.id)); await fetch(`/api/articles/${articleId}/images/${img.id}`, { method: "DELETE" }); }
  }

  async function generate() {
    setBusy(true); setError("");
    try {
      const res = await fetch(`/api/articles/${articleId}/images`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ instruction }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setImages((x) => [data.image, ...x.map((i) => ({ ...i, selected: false }))]);
      setLeft(data.imagesLeft); setImagesLeft(data.imagesLeft);
      setInstruction("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Génération impossible");
    } finally { setBusy(false); }
  }

  async function select(id: string) {
    setImages((x) => x.map((i) => ({ ...i, selected: i.id === id })));
    await fetch(`/api/articles/${articleId}/images/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ selected: true }) });
  }

  async function saveAlt(id: string, alt: string) {
    await fetch(`/api/articles/${articleId}/images/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ alt }) });
  }

  async function remove(id: string) {
    if (!window.confirm("Supprimer cette image ? Elle ne sera pas remboursée sur votre quota.")) return;
    setImages((x) => x.filter((i) => i.id !== id));
    await fetch(`/api/articles/${articleId}/images/${id}`, { method: "DELETE" });
  }

  return (
    <div className="card card-pad stack gap-s">
      <div className="row justify-between gap-xs">
        <h2 className="fs-m">Image à la une</h2>
        {left !== null && <span className="hint">{left} image{left > 1 ? "s" : ""} restante{left > 1 ? "s" : ""}</span>}
      </div>
      {!ready ? (
        <p className="alert alert-warn">Les images ne sont pas encore installées : exécutez la migration <code>0009_images.sql</code> dans Supabase.</p>
      ) : (
        <>
          {cover?.url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="cover-preview" src={cover.url} alt={cover.alt} />
          ) : (
            <p className="muted fs-s">{hasContent ? "Tournure illustre l’article dans le style de votre marque." : "Rédigez d’abord l’article : l’image s’appuie sur son contenu."}</p>
          )}
          {cover && (
            <div className="field">
              <label className="label" htmlFor={`alt-${cover.id}`}>Texte alternatif <span className="hint">lu par les moteurs de recherche</span></label>
              <input id={`alt-${cover.id}`} className="input" defaultValue={cover.alt} key={cover.id} onBlur={(e) => { if (e.target.value !== cover.alt) { setImages((x) => x.map((i) => (i.id === cover.id ? { ...i, alt: e.target.value } : i))); saveAlt(cover.id, e.target.value); } }} />
            </div>
          )}
          <div className="field">
            <label className="label" htmlFor="img-i">{cover ? "Une autre version ?" : "Une consigne ?"} <span className="hint">facultatif</span></label>
            <input id="img-i" className="input" value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder="plus lumineux, sans personnage, vue de dessus…" />
          </div>
          {error && <p className="alert alert-error" role="alert">{error}</p>}
          <button type="button" className="btn btn-primary btn-sm" onClick={generate} disabled={busy || !hasContent || left === 0}>
            {busy ? <Spinner size={14} /> : null}{busy ? "Création en cours…" : cover ? "Générer une autre image" : "Générer l’image"}
          </button>
          {!styleSet && <p className="hint">Aucun style défini : <Link href={`/sites/${profileId}?onglet=images`}>réglez le style des images</Link> pour des visuels fidèles à votre marque.</p>}
          {covers.length > 1 && (
            <div className="stack gap-xxs">
              <span className="label">Versions précédentes</span>
              <div className="row wrap gap-xs">
                {covers.map((i) => (
                  <span className="cover-thumb" key={i.id}>
                    <button type="button" aria-label="Choisir cette image" aria-pressed={i.selected} onClick={() => select(i.id)} className="cover-pick">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img className="cover-thumb-img" src={i.url} alt="" width={84} height={56} />
                    </button>
                    {!i.selected && <button className="cover-thumb-remove" type="button" aria-label="Supprimer cette image" onClick={() => remove(i.id)}><Trash size={12} /></button>}
                  </span>
                ))}
              </div>
            </div>
          )}
          <hr className="cover-divider" />
          {inlineAllowed ? (
            <>
            <div className="row justify-between gap-xs">
              <h2 className="fs-m">Images dans le texte</h2>
              {sections.some((s) => !s.imageUrl) && <button type="button" className="btn btn-secondary btn-sm" onClick={illustrateAll} disabled={!!working || left === 0}>Tout illustrer</button>}
            </div>
            {sections.length === 0 ? (
              <p className="muted fs-s">Les sections (titres H2) de l’article apparaîtront ici, avec une image possible pour chacune.</p>
            ) : (
              <ul className="gap-xs list-stack">
                {sections.map((s) => {
                  const img = s.imageUrl ? images.find((i) => i.url === s.imageUrl) : null;
                  return (
                    <li key={s.heading} className="row gap-xs">
                      {s.imageUrl && /* eslint-disable-next-line @next/next/no-img-element */ <img className="flex-none cover-section-thumb" src={s.imageUrl} alt={img?.alt ?? ""} width={64} height={40} />}
                      <span className="grow fs-s cover-section-title">{s.heading}</span>
                      {s.imageUrl
                        ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeInline(s.imageUrl!)}>Retirer</button>
                        : <button type="button" className="btn btn-secondary btn-sm" onClick={() => illustrate(s.heading)} disabled={!!working || left === 0}>{working === s.heading ? <Spinner size={14} /> : null}{working === s.heading ? "Création…" : "Illustrer"}</button>}
                    </li>
                  );
                })}
              </ul>
            )}
            {sectionError && <p className="alert alert-error" role="alert">{sectionError}</p>}
            <p className="hint">Chaque image utilise 1 image de votre quota et se place après le premier paragraphe de la section.</p>
            </>
          ) : (
            <div className="stack gap-xxs">
              <h2 className="fs-m">Images dans le texte</h2>
              <p className="muted fs-s">Une image pour chaque section de l’article : réservé au forfait <strong>Complet</strong> (45 €). Votre forfait inclut l’image à la une.</p>
              <Link className="btn btn-secondary btn-sm self-start" href="/abonnement">Voir les forfaits</Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}
