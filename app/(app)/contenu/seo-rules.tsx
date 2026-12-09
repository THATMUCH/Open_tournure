"use client";
import { TagInput } from "@/components/molecules/tag-input";
import { SiteIndexCard } from "@/components/organisms/site-index/site-index";
import type { BrandProfile } from "@/lib/types";

const LENGTHS = [{ v: 800, l: "Court, 800 mots" }, { v: 1500, l: "Standard, 1 500 mots" }, { v: 2500, l: "Long, 2 500 mots" }];
const RULES: { k: keyof BrandProfile["seo_rules"]; l: string }[] = [
  { k: "single_h1", l: "Un seul H1, repris du titre" },
  { k: "h2_every_300", l: "Un H2 environ tous les 300 mots" },
  { k: "faq", l: "Une FAQ en fin d'article" },
  { k: "toc", l: "Un sommaire en début d'article" },
];

/** Règles SEO du site (hors mots-clés, qui sont en tête de page) : chaque article les respecte. */
export function SeoRules({ p, update, saveState }: {
  p: BrandProfile;
  update: <K extends keyof BrandProfile>(k: K, v: BrandProfile[K]) => void;
  saveState: "saved" | "saving" | "error";
}) {
  return (
    <section role="tabpanel" id="panel-regles" aria-labelledby="tab-regles" className="card card-pad stack gap-m">
      <div className="row wrap justify-between gap-sm">
        <span className="stack gap-xxs">
          <strong className="fs-m">Règles SEO de {p.name}</strong>
          <span className="hint">Concurrents, longueur et structure des articles. Chaque article les respecte.</span>
        </span>
        <span className="hint" aria-live="polite">{saveState === "saving" ? "Enregistrement…" : saveState === "error" ? "Échec de l'enregistrement" : "Enregistré"}</span>
      </div>
      <div className="field"><label className="label" htmlFor="comp">Concurrents à surveiller</label><TagInput id="comp" value={p.competitors} onChange={(v) => update("competitors", v)} placeholder="https://… puis Entrée" /><span className="hint">Pour éviter de reprendre leurs angles, jamais pour les citer.</span></div>
      <div className="row wrap justify-between gap-sm">
        <span className="label" id="len">Longueur par défaut</span>
        <div className="seg" role="group" aria-labelledby="len">
          {LENGTHS.map((l) => <button key={l.v} type="button" aria-pressed={p.default_length === l.v} onClick={() => update("default_length", l.v)}>{l.l}</button>)}
        </div>
      </div>
      <div className="stack">
        <span className="label mb-xxs">Structure des titres</span>
        {RULES.map((r) => (
          <div key={r.k} className="row justify-between gap-sm content-row-line">
            <span id={`r-${r.k}`}>{r.l}</span>
            <button type="button" role="switch" className="switch" aria-checked={p.seo_rules[r.k]} aria-labelledby={`r-${r.k}`} onClick={() => update("seo_rules", { ...p.seo_rules, [r.k]: !p.seo_rules[r.k] })} />
          </div>
        ))}
      </div>
      <div className="field"><label className="label" htmlFor="pp">Pages à mettre en avant (maillage interne)</label><TagInput id="pp" value={p.priority_pages} onChange={(v) => update("priority_pages", v)} placeholder="/boutique, /contact… puis Entrée" /></div>
      <SiteIndexCard profileId={p.id} />
    </section>
  );
}
