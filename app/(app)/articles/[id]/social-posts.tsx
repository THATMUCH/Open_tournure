"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { Facebook, Instagram, LinkedIn, Spinner, Trash, XLogo } from "@/components/atoms/icons";
import { canUseSocial } from "@/lib/plans";
import { useSession } from "@/lib/stores/session-store";
import { LINK_PLACEHOLDER, NETWORKS, NETWORK_IDS, type NetworkId } from "@/lib/social";
import type { SocialPost } from "@/lib/types";
import "./social-posts.css";

const NETWORK_ICONS: Record<NetworkId, React.ReactNode> = {
  linkedin: <LinkedIn size={16} />, instagram: <Instagram size={16} />, facebook: <Facebook size={16} />, x: <XLogo size={16} />,
};

/** Textes pour les réseaux sociaux, écrits à partir de l'article et affichés sous lui. Forfait Complet. */
export function SocialPosts({ articleId, hasContent, initial, ready }: { articleId: string; hasContent: boolean; initial: SocialPost[]; ready: boolean }) {
  const allowed = useSession((s) => canUseSocial(s.account?.plan));
  const [posts, setPosts] = useState(initial);
  const [selected, setSelected] = useState<NetworkId[]>([...NETWORK_IDS]);
  const [instruction, setInstruction] = useState("");
  const [busy, setBusy] = useState<NetworkId[] | null>(null);
  /** Réécriture d'un seul texte (bouton de sa carte) : le spinner est alors sur cette carte, pas sur le bouton principal. */
  const [single, setSingle] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const [saved, setSaved] = useState<Record<string, "saving" | "saved" | "error">>({});
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  async function generate(networks: NetworkId[], one = false) {
    setBusy(networks); setSingle(one); setError("");
    try {
      const res = await fetch(`/api/articles/${articleId}/reseaux`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ networks, instruction: instruction.trim() || undefined }) });
      const data = await res.json().catch(() => ({ error: `Le serveur n'a pas répondu à temps (HTTP ${res.status}), réessayez.` }));
      if (!res.ok || data.error) throw new Error(data.error ?? "Rédaction impossible");
      const fresh = data.posts as SocialPost[];
      setPosts((x) => [...x.filter((p) => !fresh.some((f) => f.network === p.network)), ...fresh]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Rédaction impossible");
    } finally { setBusy(null); }
  }

  function edit(post: SocialPost, content: string) {
    setPosts((x) => x.map((p) => (p.id === post.id ? { ...p, content } : p)));
    setSaved((s) => ({ ...s, [post.id]: "saving" }));
    clearTimeout(timers.current[post.id]);
    timers.current[post.id] = setTimeout(async () => {
      const res = await fetch(`/api/articles/${articleId}/reseaux/${post.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content }) });
      setSaved((s) => ({ ...s, [post.id]: res.ok ? "saved" : "error" }));
    }, 800);
  }

  async function remove(post: SocialPost) {
    setPosts((x) => x.filter((p) => p.id !== post.id));
    await fetch(`/api/articles/${articleId}/reseaux/${post.id}`, { method: "DELETE" });
  }

  async function copy(post: SocialPost) {
    try { await navigator.clipboard.writeText(post.content); setCopied(post.id); setTimeout(() => setCopied(null), 2000); } catch { /* presse-papiers indisponible */ }
  }

  if (!allowed) {
    return (
      <section className="card card-pad stack gap-xs" aria-label="Réseaux sociaux">
        <h2 className="fs-m">Réseaux sociaux</h2>
        <p className="muted">Des textes prêts à publier sur LinkedIn, Instagram, Facebook et X, écrits à partir de cet article dans le ton de votre marque : réservé au forfait <strong>Complet</strong> (45 €).</p>
        <Link className="btn btn-secondary btn-sm self-start" href="/abonnement">Voir les forfaits</Link>
      </section>
    );
  }

  const ordered = NETWORK_IDS.flatMap((n) => posts.filter((p) => p.network === n));
  const working = busy !== null;
  const generatingAll = working && !single;
  return (
    <section className="card card-pad stack gap-s" aria-label="Réseaux sociaux">
      <div className="stack gap-xxs">
        <h2 className="fs-m">Réseaux sociaux</h2>
        <p className="muted fs-s">Un texte par réseau, écrit à partir de l’article et dans le ton de la marque. Relisez, ajustez, puis copiez.</p>
      </div>
      {!ready ? (
        <p className="alert alert-warn">Les textes ne sont pas encore installés : exécutez la migration <code>0014_reseaux_sociaux.sql</code> dans Supabase.</p>
      ) : (
        <>
          <fieldset className="stack gap-xs fieldset-reset">
            <legend className="label mb-xxs">Pour quels réseaux ?</legend>
            <div className="row wrap gap-xs">
              {NETWORK_IDS.map((n) => (
                <button key={n} type="button" className="chip" aria-pressed={selected.includes(n)} disabled={working}
                  onClick={() => setSelected((s) => (s.includes(n) ? s.filter((x) => x !== n) : [...s, n]))}>{NETWORKS[n].label}</button>
              ))}
            </div>
          </fieldset>
          <div className="field">
            <label className="label" htmlFor="soc-i">Une consigne ? <span className="hint">facultatif</span></label>
            <input id="soc-i" className="input" value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder="par exemple : insister sur le gain de temps, ton plus direct…" disabled={working} />
          </div>
          {error && <p className="alert alert-error" role="alert">{error}</p>}
          <div className="row wrap gap-sm">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => generate(selected)} disabled={working || !hasContent || selected.length === 0}>
              {generatingAll ? <Spinner size={14} /> : null}{generatingAll ? "Rédaction en cours…" : ordered.length ? "Réécrire les textes" : "Écrire les textes"}
            </button>
            {!hasContent && <span className="hint">Rédigez d’abord l’article.</span>}
            {generatingAll && <span className="hint">Comptez 20 à 40 secondes.</span>}
          </div>

          {ordered.length > 0 && (
            <div className="stack gap-s">
              {ordered.map((p) => {
                const spec = NETWORKS[p.network];
                const over = p.content.length > spec.max;
                const regenerating = single && busy?.[0] === p.network;
                return (
                  <div key={p.id} className="stack gap-xs social-post">
                    <div className="row wrap justify-between gap-xs">
                      <strong className="row gap-xs">{NETWORK_ICONS[p.network]}{spec.label}</strong>
                      <span className={`hint${over ? " text-error" : ""}`}>{p.content.length} / {spec.max} caractères · {saved[p.id] === "saving" ? "Enregistrement…" : saved[p.id] === "error" ? "Échec de l’enregistrement" : "Enregistré"}</span>
                    </div>
                    <label className="sr-only" htmlFor={`soc-${p.id}`}>Texte pour {spec.label}</label>
                    <textarea id={`soc-${p.id}`} className="input social-post-text" rows={p.network === "x" ? 4 : 9} value={p.content} onChange={(e) => edit(p, e.target.value)} />
                    {p.content.includes(LINK_PLACEHOLDER) && <span className="hint">Remplacez {LINK_PLACEHOLDER} par l’adresse de l’article une fois en ligne.</span>}
                    <div className="row wrap gap-xs">
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => copy(p)}>{copied === p.id ? "Copié" : "Copier"}</button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => generate([p.network], true)} disabled={working}>{regenerating ? <Spinner size={14} /> : null}{regenerating ? "Réécriture…" : "Réécrire celui-ci"}</button>
                      <button type="button" className="btn btn-ghost btn-sm" aria-label={`Supprimer le texte ${spec.label}`} onClick={() => remove(p)} disabled={working}><Trash size={14} /></button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
