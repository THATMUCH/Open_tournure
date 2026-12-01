"use client";
import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Close, Spinner } from "@/components/atoms/icons";
import { ScoreRing } from "@/components/atoms/score-ring";
import { TagInput } from "@/components/molecules/tag-input";
import { useToast } from "@/components/molecules/toast";
import { useProfileAutosave } from "@/lib/use-profile-autosave";
import { useSwitchSite } from "@/lib/use-switch-site";
import { completeness, missingHref } from "@/lib/completeness";
import type { BrandProfile, Example, Source } from "@/lib/types";
import { TONES } from "../nouveau/onboarding";
import "./profile-editor.css";

const TABS = [
  { id: "identite", label: "Identité" },
  { id: "business", label: "Business" },
  { id: "sources", label: "Sources" },
  { id: "auteur", label: "Auteur" },
  { id: "exemples", label: "Exemples" },
  { id: "images", label: "Images" },
  { id: "publication", label: "Publication" },
] as const;

const IMAGE_STYLES = ["Photo réaliste", "Illustration éditoriale", "Flat design", "3D douce", "Aquarelle", "Minimaliste", "Dessin au trait", "Collage"];
const ASPECTS = [{ v: "16:9", l: "Large, 16:9" }, { v: "4:3", l: "Classique, 4:3" }, { v: "1:1", l: "Carré, 1:1" }] as const;
type TabId = (typeof TABS)[number]["id"];

const PER_WEEK = [1, 2, 3, 4, 5];
const HORIZONS = [1, 2, 4, 6, 8];

export function ProfileEditor({ initial, initialTab }: { initial: BrandProfile; initialTab?: string }) {
  const router = useRouter();
  const switchSite = useSwitchSite();
  const [tab, setTab] = useState<TabId>((TABS.find((t) => t.id === initialTab)?.id ?? "identite") as TabId);
  const { p, update, saveState } = useProfileAutosave(initial);
  const { toast } = useToast();
  const tLang = useTranslations("ContentLanguage");

  const [suggesting, setSuggesting] = useState(false);

  /** Pré-remplit le style d'image avec les couleurs et le ton du site. */
  async function suggestStyle() {
    if (!p.site_url) return;
    const hasStyle = Object.values(p.image_style ?? {}).some((v) => (Array.isArray(v) ? v.length : v));
    if (hasStyle && !window.confirm("Remplacer le style d'image actuel par celui proposé d'après votre site ?")) return;
    setSuggesting(true);
    try {
      const res = await fetch("/api/profils/style-images", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: p.site_url }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      update("image_style", data.image_style);
      toast("Style proposé d'après votre site. Ajustez-le si besoin.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Analyse impossible");
    } finally { setSuggesting(false); }
  }

  const c = completeness(p);
  const idx = TABS.findIndex((t) => t.id === tab);

  async function remove() {
    if (!window.confirm(`Supprimer le site « ${p.name} » et tous ses articles ? Cette action est définitive.`)) return;
    const res = await fetch(`/api/profils/${p.id}`, { method: "DELETE" });
    if (res.ok) { router.push("/sites"); router.refresh(); }
  }

  return (
    <>
      <div className="stack gap-sm">
        <nav aria-label="Fil d'Ariane" className="hint"><Link href="/sites">Mes sites</Link> / <span aria-current="page">{p.name}</span></nav>
        <header className="row wrap justify-between gap-s">
          <div className="stack gap-xxs">
            <h1 className="page-title">{p.name}</h1>
            <span className="muted">{[p.site_url?.replace(/^https?:\/\//, ""), p.sector].filter(Boolean).join(", ")}</span>
          </div>
          <div className="row wrap gap-sm">
            <span className="hint" aria-live="polite">{saveState === "saving" ? "Enregistrement…" : saveState === "error" ? "Échec de l'enregistrement" : "Enregistré"}</span>
            <button type="button" className="btn btn-primary" onClick={() => switchSite(p.id, "/articles/nouveau")}>Générer un article</button>
          </div>
        </header>
      </div>

      <div role="tablist" aria-label="Sections du site" className="tabs">
        {TABS.map((t) => (
          <button key={t.id} role="tab" type="button" className="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>

      <div className="split">
        <section role="tabpanel" aria-label={TABS[idx].label} className="primary card card-pad stack gap-m p-l">
          {tab === "identite" && (
            <>
              <Intro title="Identité de marque" text="Comment la marque parle à ses lecteurs. C'est la base de chaque texte." />
              <div className="field"><label className="label" htmlFor="name">Nom du site</label><input id="name" className="input" value={p.name} onChange={(e) => update("name", e.target.value)} /></div>
              <fieldset className="stack gap-xs fieldset-reset">
                <legend className="label mb-xs">Ton de la marque <span className="hint">(trois au maximum, c&rsquo;est plus net)</span></legend>
                <div className="row wrap gap-xs">
                  {TONES.map((t) => {
                    const on = p.tones.includes(t);
                    return <button key={t} type="button" className="chip" aria-pressed={on} onClick={() => update("tones", on ? p.tones.filter((x) => x !== t) : [...p.tones, t].slice(-3))}>{t}</button>;
                  })}
                </div>
              </fieldset>
              <div className="row wrap justify-between gap-sm profile-editor-callout">
                <span className="stack"><span className="label" id="adr">Adresse au lecteur</span><span className="hint">Appliquée à tout l&rsquo;article, titres compris.</span></span>
                <div className="seg" role="group" aria-labelledby="adr">
                  <button type="button" aria-pressed={p.address === "tu"} onClick={() => update("address", "tu")}>Tutoiement</button>
                  <button type="button" aria-pressed={p.address === "vous"} onClick={() => update("address", "vous")}>Vouvoiement</button>
                </div>
              </div>
              <div className="row wrap justify-between gap-sm profile-editor-callout">
                <span className="stack"><span className="label" id="clang">{tLang("label")}</span><span className="hint">{tLang("hint")}</span></span>
                <div className="seg" role="group" aria-labelledby="clang">
                  <button type="button" aria-pressed={(p.content_language ?? "fr") === "fr"} onClick={() => update("content_language", "fr")}>{tLang("fr")}</button>
                  <button type="button" aria-pressed={p.content_language === "en"} onClick={() => update("content_language", "en")}>{tLang("en")}</button>
                </div>
              </div>
              <div className="grid-auto gap-s">
                <div className="field"><label className="label" htmlFor="wy">Mots à privilégier</label><TagInput id="wy" value={p.words_preferred} onChange={(v) => update("words_preferred", v)} /></div>
                <div className="field"><label className="label" htmlFor="wn">Mots à éviter</label><TagInput id="wn" avoid value={p.words_avoided} onChange={(v) => update("words_avoided", v)} /></div>
              </div>
              <div className="field">
                <label className="label" htmlFor="ins">Consignes libres</label>
                <textarea id="ins" className="input" rows={4} value={p.instructions ?? ""} onChange={(e) => update("instructions", e.target.value)} placeholder="Ex. : phrases courtes, jamais de promesses santé, une touche d'humour léger." />
              </div>
            </>
          )}

          {tab === "business" && (
            <>
              <Intro title="Business" text="Ce que vous vendez, à qui, et pourquoi chez vous plutôt qu’ailleurs." />
              <div className="grid-auto gap-s">
                <div className="field"><label className="label" htmlFor="sec">Secteur</label><input id="sec" className="input" value={p.sector ?? ""} onChange={(e) => update("sector", e.target.value)} /></div>
                <div className="field"><label className="label" htmlFor="url">Site</label><input id="url" className="input" value={p.site_url ?? ""} onChange={(e) => update("site_url", e.target.value)} /></div>
              </div>
              <div className="field"><label className="label" htmlFor="aud">Cible</label><textarea id="aud" className="input" rows={2} value={p.audience ?? ""} onChange={(e) => update("audience", e.target.value)} /></div>
              <div className="field"><label className="label" htmlFor="off">Offres</label><TagInput id="off" value={p.offers} onChange={(v) => update("offers", v)} /></div>
              <div className="field"><label className="label" htmlFor="usp">Ce qui vous distingue</label><textarea id="usp" className="input" rows={2} value={p.usp ?? ""} onChange={(e) => update("usp", e.target.value)} /></div>
            </>
          )}

          {tab === "sources" && (
            <>
              <Intro title="Sources de vérité" text="Prix, délais, caractéristiques : Tournure ne cite que ce qui figure ici. Le reste, il le formule sans l'inventer." />
              <DocList items={p.sources} onRemove={(i) => update("sources", p.sources.filter((_, j) => j !== i))} />
              <AddDoc kind="source" onAdd={(s) => { update("sources", [...p.sources, s]); toast("Source ajoutée."); }} />
            </>
          )}

          {tab === "auteur" && (
            <>
              <Intro title="Auteur des articles" text="Un article signé par une vraie personne inspire plus confiance, aux lecteurs comme à Google." />
              <div className="grid-auto gap-s">
                <div className="field"><label className="label" htmlFor="an">Nom affiché</label><input id="an" className="input" value={p.author.name ?? ""} onChange={(e) => update("author", { ...p.author, name: e.target.value })} /></div>
                <div className="field"><label className="label" htmlFor="ar">Fonction</label><input id="ar" className="input" value={p.author.role ?? ""} onChange={(e) => update("author", { ...p.author, role: e.target.value })} /></div>
              </div>
              <div className="field"><label className="label" htmlFor="ab">Courte biographie</label><textarea id="ab" className="input" rows={3} value={p.author.bio ?? ""} onChange={(e) => update("author", { ...p.author, bio: e.target.value })} /></div>
              <div className="field"><label className="label" htmlFor="au">Page « À propos » ou LinkedIn</label><input id="au" className="input" value={p.author.url ?? ""} onChange={(e) => update("author", { ...p.author, url: e.target.value })} /></div>
            </>
          )}

          {tab === "images" && (() => {
            const st = p.image_style ?? {};
            const set = (fields: Partial<typeof st>) => update("image_style", { ...st, ...fields });
            return (
              <>
                <Intro title="Style des images" text="Comme pour le ton des textes : Tournure s'appuie sur ces réglages pour illustrer chaque article dans l'esprit de votre marque." />
                <div className="alert alert-info gap-xs">
                  <span>{p.site_url ? "Tournure peut déduire le style, l’ambiance et les couleurs de votre site." : "Ce site n’a pas d’adresse : renseignez le style à la main."}</span>
                  <button type="button" className="btn btn-secondary btn-sm self-start" disabled={suggesting || !p.site_url} onClick={suggestStyle}>
                    {suggesting ? <Spinner size={14} /> : null}{suggesting ? "Analyse du site…" : "Pré-remplir depuis mon site"}
                  </button>
                </div>
                <div className="field">
                  <span className="label" id="is-l">Style visuel</span>
                  <div className="row wrap gap-xs" role="group" aria-labelledby="is-l">
                    {IMAGE_STYLES.map((x) => (
                      <button key={x} type="button" className="btn btn-sm btn-toggle" aria-pressed={st.style === x} onClick={() => set({ style: st.style === x ? "" : x })}>{x}</button>
                    ))}
                  </div>
                </div>
                <div className="field"><label className="label" htmlFor="im-s">Ou décrivez-le avec vos mots</label><input id="im-s" className="input" value={st.style ?? ""} onChange={(e) => set({ style: e.target.value })} placeholder="par exemple : illustration vectorielle, formes arrondies, ombres douces" /></div>
                <div className="field"><label className="label" htmlFor="im-p">Couleurs de la marque <span className="hint">codes ou noms, par exemple #4C2A9A ou turquoise</span></label><TagInput id="im-p" value={st.palette ?? []} onChange={(v) => set({ palette: v })} /></div>
                <div className="field"><label className="label" htmlFor="im-m">Ambiance</label><input id="im-m" className="input" value={st.mood ?? ""} onChange={(e) => set({ mood: e.target.value })} placeholder="lumineuse, chaleureuse, professionnelle, rassurante…" /></div>
                <div className="field"><label className="label" htmlFor="im-a">À éviter dans les images</label><TagInput id="im-a" avoid value={st.avoid ?? []} onChange={(v) => set({ avoid: v })} placeholder="visages, mains, logos, ordinateurs…" /></div>
                <div className="field"><label className="label" htmlFor="im-n">Consignes libres</label><textarea id="im-n" className="input" rows={3} value={st.notes ?? ""} onChange={(e) => set({ notes: e.target.value })} placeholder="par exemple : toujours un fond clair, des objets du quotidien, jamais de personnages" /></div>
                <div className="field">
                  <label className="label" htmlFor="im-f">Format par défaut</label>
                  <select id="im-f" className="input profile-editor-select-narrow" value={st.aspect ?? "16:9"} onChange={(e) => set({ aspect: e.target.value as "16:9" | "4:3" | "1:1" })}>
                    {ASPECTS.map((a) => <option key={a.v} value={a.v}>{a.l}</option>)}
                  </select>
                </div>
              </>
            );
          })()}

          {tab === "publication" && (
            <>
              <Intro title="Rythme de publication" text="Combien d'articles par semaine, et comment ils partent vers votre site. La page Stratégie s'en sert pour proposer le calendrier." />
              <div className="grid-auto gap-s">
                <div className="field">
                  <label className="label" htmlFor="pw">Rythme</label>
                  <select id="pw" className="input" value={p.publish_per_week} onChange={(e) => update("publish_per_week", Number(e.target.value))}>
                    {PER_WEEK.map((n) => <option key={n} value={n}>{n} article{n > 1 ? "s" : ""} par semaine</option>)}
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="wk">Horizon d&rsquo;un calendrier</label>
                  <select id="wk" className="input" value={p.publish_weeks} onChange={(e) => update("publish_weeks", Number(e.target.value))}>
                    {HORIZONS.map((n) => <option key={n} value={n}>{n} semaine{n > 1 ? "s" : ""}</option>)}
                  </select>
                </div>
              </div>
              <p className="hint">Un calendrier propose {p.publish_per_week * p.publish_weeks} sujets.</p>
              <div className="row justify-between gap-sm profile-editor-row-line">
                <span className="stack"><span id="ap">Publier automatiquement à la date prévue</span><span className="hint">WordPress uniquement. Sinon, les articles arrivent en brouillon daté, à valider dans votre CMS.</span></span>
                <button type="button" role="switch" className="switch" aria-checked={p.auto_publish} aria-labelledby="ap" onClick={() => update("auto_publish", !p.auto_publish)} />
              </div>
            </>
          )}

          {tab === "exemples" && (
            <>
              <Intro title="Articles de référence" text="Deux ou trois articles dont vous êtes fier. Tournure s'en inspire pour le rythme et les tournures, sans les recopier." />
              <DocList items={p.examples} onRemove={(i) => update("examples", p.examples.filter((_, j) => j !== i))} italic />
              {p.examples.length < 3 && <AddDoc kind="exemple" onAdd={(s) => { update("examples", [...p.examples, s as Example]); toast("Exemple ajouté."); }} />}
            </>
          )}

          <div className="row justify-between profile-editor-footer">
            <button type="button" className="btn btn-ghost" disabled={idx === 0} onClick={() => setTab(TABS[idx - 1].id)}>Section précédente</button>
            <button type="button" className="btn btn-secondary" disabled={idx === TABS.length - 1} onClick={() => setTab(TABS[idx + 1].id)}>Section suivante</button>
          </div>
        </section>

        <aside className="aside">
          <div className="card card-pad stack gap-s">
            <div className="row gap-s">
              <ScoreRing accent value={c.pct} label={`Site complet à ${c.pct} %`} />
              <div className="stack gap-xxs">
                <p className="fw-bold">Site complet à {c.pct} %</p>
                <p className="hint">{c.pct >= 80 ? "Très bon niveau : les textes collent à votre ton." : "Quelques ajouts rendront les textes plus fidèles."}</p>
              </div>
            </div>
            <ul className="stack gap-xs list-reset">
              {c.missing.slice(0, 4).map((m) => (
                <li key={m.key} className="row justify-between gap-xs fs-s">
                  {m.tab === "seo"
                    ? <Link className="profile-editor-link-button" href={missingHref(p.id, m.tab)}>{m.label}</Link>
                    : <button className="profile-editor-link-button" type="button" onClick={() => setTab(m.tab as TabId)}>{m.label}</button>}
                  <strong className="nowrap text-accent">+ {m.weight} %</strong>
                </li>
              ))}
            </ul>
          </div>
          <div className="card card-pad stack gap-xs no-shadow">
            <p className="eyebrow">Zone sensible</p>
            <button type="button" className="btn btn-danger btn-sm self-start profile-editor-btn-flush" onClick={remove}>Supprimer ce site</button>
          </div>
        </aside>
      </div>
    </>
  );
}

function Intro({ title, text }: { title: string; text: string }) {
  return (
    <div className="stack gap-xxs">
      <h2 className="fs-l">{title}</h2>
      <p className="muted">{text}</p>
    </div>
  );
}

function DocList({ items, onRemove, italic }: { items: (Source | Example)[]; onRemove: (i: number) => void; italic?: boolean }) {
  if (!items.length) return <p className="hint">Rien pour l’instant.</p>;
  return (
    <ul className="stack gap-xs list-reset">
      {items.map((s, i) => (
        <li key={`${s.title}-${i}`} className="row gap-sm items-start profile-editor-source-item">
          <div className="stack grow gap-xxs">
            <strong className="fs-s">{s.title}</strong>
            {s.url && <span className="hint nowrap truncate">{s.url}</span>}
            <span className={italic ? "read profile-editor-italic" : "hint"}>{s.text.slice(0, 160)}…</span>
          </div>
          <button type="button" className="icon-btn" aria-label={`Retirer ${s.title}`} onClick={() => onRemove(i)}><Close /></button>
        </li>
      ))}
    </ul>
  );
}

function AddDoc({ kind, onAdd }: { kind: "source" | "exemple"; onAdd: (s: Source) => void }) {
  const [mode, setMode] = useState<"url" | "texte">("url");
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function addUrl() {
    setBusy(true); setError("");
    const res = await fetch("/api/sources/fetch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { setError(data.error); return; }
    onAdd(data); setUrl("");
  }

  return (
    <div className="card-dashed stack gap-s profile-editor-dashed">
      <div className="row wrap justify-between gap-sm">
        <strong>{kind === "source" ? "Ajouter une source" : "Ajouter un article de référence"}</strong>
        <div className="seg" role="group" aria-label="Type d'ajout">
          <button type="button" aria-pressed={mode === "url"} onClick={() => setMode("url")}>Depuis une page</button>
          <button type="button" aria-pressed={mode === "texte"} onClick={() => setMode("texte")}>Coller un texte</button>
        </div>
      </div>
      {mode === "url" ? (
        <div className="row wrap gap-xs">
          <label className="sr-only" htmlFor={`${kind}-url`}>Adresse de la page</label>
          <input id={`${kind}-url`} className="input grow profile-editor-url-input" placeholder="https://votre-site.fr/page" value={url} onChange={(e) => setUrl(e.target.value)} />
          <button type="button" className="btn btn-primary" disabled={!url || busy} onClick={addUrl}>{busy ? <Spinner /> : null}Lire la page</button>
        </div>
      ) : (
        <div className="stack gap-xs">
          <div className="field"><label className="label" htmlFor={`${kind}-t`}>Titre</label><input id={`${kind}-t`} className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          <div className="field"><label className="label" htmlFor={`${kind}-x`}>Texte</label><textarea id={`${kind}-x`} className="input" rows={6} value={text} onChange={(e) => setText(e.target.value)} /></div>
          <button type="button" className="btn btn-primary self-start" disabled={!title || text.length < 100} onClick={() => { onAdd({ title, text }); setTitle(""); setText(""); }}>Ajouter</button>
        </div>
      )}
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      <p className="hint">{kind === "source" ? "Fiches produits, page « À propos », conditions de livraison, catalogue copié-collé…" : "Choisissez des articles qui vous ressemblent vraiment, pas les plus visités."}</p>
    </div>
  );
}
