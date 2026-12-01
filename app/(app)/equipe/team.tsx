"use client";
import { useLocale } from "next-intl";
import { useState } from "react";
import { intlTag } from "@/i18n/config";
import { useRouter } from "next/navigation";
import { Plus, Spinner } from "@/components/atoms/icons";
import { useToast } from "@/components/molecules/toast";
import "./team.css";

export type Member = { member_id: string; email: string; created_at: string };
export type Invite = { id: string; token: string; email: string | null; expires_at: string; created_at: string };

const MAX = 5;
const day = (iso: string, locale: string) => new Intl.DateTimeFormat(intlTag(locale), { day: "numeric", month: "long" }).format(new Date(iso));

export function Team({ email, userId, members: initialMembers, invites: initialInvites, isMember, ownerName, missingTables, siteUrl }: {
  email: string; userId: string; members: Member[]; invites: Invite[]; isMember: boolean; ownerName: string | null; missingTables: boolean; siteUrl: string;
}) {
  const router = useRouter();
  const locale = useLocale();
  const { toast } = useToast();
  const [members, setMembers] = useState(initialMembers);
  const [invites, setInvites] = useState(initialInvites);
  const [busy, setBusy] = useState(false);
  const [mail, setMail] = useState("");
  const [error, setError] = useState("");
  const link = (i: Invite) => `${siteUrl && !/localhost/.test(siteUrl) ? siteUrl.replace(/\/$/, "") : window.location.origin}/equipe/rejoindre?token=${i.token}`;

  /** Invite par adresse e-mail (rattachement automatique à la connexion) ou, sans adresse, par un lien. */
  async function invite(e?: React.FormEvent, withEmail = true) {
    e?.preventDefault();
    setBusy(true); setError("");
    const res = await fetch("/api/equipe/invitations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(withEmail && mail.trim() ? { email: mail.trim() } : {}) });
    const data = await res.json().catch(() => ({ error: `Le serveur n'a pas répondu (HTTP ${res.status}).` }));
    setBusy(false);
    if (!res.ok) { setError(data.error); return; }
    setInvites((x) => [data.invite, ...x]);
    if (data.invite.email) {
      setMail("");
      if (data.email?.sent) toast(`Invitation envoyée à ${data.invite.email}.`);
      else setError(`Invitation créée pour ${data.invite.email}, mais l’e-mail n’a pas pu partir${data.email?.error ? ` : ${data.email.error}` : ""} Copiez le lien ci-dessous pour le lui envoyer.`);
    }
    else copy(data.invite);
  }

  async function copy(i: Invite) {
    try { await navigator.clipboard.writeText(link(i)); toast("Lien copié. Envoyez-le à votre collègue."); } catch { toast("Copiez le lien affiché."); }
  }

  async function revoke(id: string) {
    setInvites((x) => x.filter((i) => i.id !== id));
    await fetch(`/api/equipe/invitations/${id}`, { method: "DELETE" });
  }

  async function removeMember(m: Member) {
    const self = m.member_id === userId;
    if (!window.confirm(self ? "Quitter cette équipe ? Vous perdrez l’accès à ses sites et articles." : `Retirer ${m.email || "ce membre"} de l’équipe ?`)) return;
    const res = await fetch(`/api/equipe/membres/${m.member_id}`, { method: "DELETE" });
    if (!res.ok) { toast("Action impossible."); return; }
    setMembers((x) => x.filter((y) => y.member_id !== m.member_id));
    if (self) { router.push("/tableau-de-bord"); router.refresh(); }
  }

  return (
    <>
      <header className="stack gap-xs">
        <p className="eyebrow">Mon équipe</p>
        <h1 className="page-title">Travaillez à plusieurs.</h1>
        <p className="muted fs-m measure-640">Les membres voient les mêmes sites, articles, stratégies et connexions que vous, et puisent dans les mêmes articles du mois. Seul le propriétaire gère l’équipe.</p>
      </header>

      {missingTables && <div className="alert alert-warn" role="alert">Les tables d’équipe n’existent pas encore. Exécutez la migration <code>0006_equipe.sql</code> dans Supabase.</div>}

      <section className="card stack gap-0" aria-label="Membres">
        <div className="row wrap justify-between gap-sm row-divider">
          <h2 className="fs-m">Membres{!isMember && <span className="hint"> {members.length + 1} / {MAX + 1}</span>}</h2>
        </div>
        {!isMember && (
          <form onSubmit={(e) => invite(e)} className="stack gap-xs row-divider">
            <label className="label" htmlFor="invite-mail">Inviter par adresse e-mail</label>
            <div className="row wrap gap-xs">
              <input id="invite-mail" className="input grow team-invite-input" type="email" required value={mail} onChange={(e) => setMail(e.target.value)} placeholder="collegue@votre-entreprise.fr" disabled={missingTables} />
              <button className="btn btn-primary btn-sm" disabled={busy || missingTables || members.length + invites.length >= MAX}>{busy ? <Spinner size={14} /> : <Plus size={14} />}Inviter</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => invite(undefined, false)} disabled={busy || missingTables || members.length + invites.length >= MAX}>Créer un lien d’invitation</button>
            </div>
            <span className="hint">Votre collègue se connecte sur Tournure avec cette adresse : elle rejoint automatiquement votre équipe. Elle doit le faire avant d’ajouter ses propres sites.</span>
            {error && <p className="alert alert-error" role="alert">{error}</p>}
          </form>
        )}
        <ul className="list-reset">
          <li className="row gap-sm row-divider">
            <span className="grow"><strong>{isMember ? (ownerName || "Propriétaire de l’équipe") : email}</strong>{!isMember && <span className="hint"> · vous</span>}</span>
            <span className="badge badge-ok">Propriétaire</span>
          </li>
          {members.map((m) => (
            <li key={m.member_id} className="row gap-sm row-divider">
              <span className="grow"><strong>{m.email || "Membre"}</strong>{m.member_id === userId && <span className="hint"> · vous</span>}<div className="hint">Arrivé le {day(m.created_at, locale)}</div></span>
              <span className="badge badge-neutral">Membre</span>
              {(!isMember || m.member_id === userId) && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeMember(m)}>{m.member_id === userId ? "Quitter" : "Retirer"}</button>
              )}
            </li>
          ))}
        </ul>
      </section>

      {!isMember && invites.length > 0 && (
        <section className="card stack gap-0" aria-label="Invitations en attente">
          <h2 className="fs-m row-divider">Invitations en attente</h2>
          <ul className="list-reset">
            {invites.map((i) => (
              <li key={i.id} className="stack gap-xs row-divider">
                <div className="row wrap gap-xs justify-between">
                  <span className="hint">{i.email ? <><strong>{i.email}</strong> · en attente de sa première connexion · valable jusqu’au {day(i.expires_at, locale)}</> : <>Lien à usage unique · valable jusqu’au {day(i.expires_at, locale)}</>}</span>
                  <span className="row gap-xs">
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => copy(i)}>Copier le lien</button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => revoke(i.id)}>Annuler</button>
                  </span>
                </div>
                <input className="input" readOnly value={link(i)} onFocus={(e) => e.currentTarget.select()} aria-label="Lien d’invitation" />
              </li>
            ))}
          </ul>
        </section>
      )}

      {!isMember && (
        <p className="hint measure-640">Un lien d’invitation ne fonctionne qu’une fois : la personne l’ouvre, se connecte, puis accepte. Dans les deux cas, elle doit utiliser un compte qui n’a pas encore ses propres sites. Si elle en a déjà créé, contactez le support pour la rattacher.</p>
      )}
    </>
  );
}
