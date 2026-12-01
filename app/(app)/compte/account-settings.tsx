"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@/components/atoms/icons";
import { useToast } from "@/components/molecules/toast";
import "./account-settings.css";

type Result = { ok: true } | { ok: false; error: string };

async function send(url: string, method: "PATCH" | "POST", body: unknown): Promise<Result> {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({ error: `Le serveur n'a pas répondu (HTTP ${res.status}).` }));
  return res.ok ? { ok: true } : { ok: false, error: data.error };
}

export type AiSettings = {
  models: { id: string; provider: string }[];
  selected: string;
  effective: string | null;
  editable: boolean;
};

export function AccountSettings({ email, pendingEmail, firstName, lastName, phone, ai }: {
  email: string; pendingEmail: string | null; firstName: string; lastName: string; phone: string; ai: AiSettings;
}) {
  const initials = ((firstName[0] ?? "") + (lastName[0] ?? "") || email.slice(0, 2)).toUpperCase();
  return (
    <>
      <header className="stack gap-xs">
        <h1 className="page-title">Mon compte</h1>
        <p className="muted measure-640">Vos informations personnelles et votre adresse e-mail.</p>
      </header>
      <ProfileForm email={email} initials={initials} firstName={firstName} lastName={lastName} phone={phone} />
      <EmailForm email={email} pendingEmail={pendingEmail} />
      <AiModelForm {...ai} />
    </>
  );
}

function ProfileForm({ email, initials, ...initial }: { email: string; initials: string; firstName: string; lastName: string; phone: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [first, setFirst] = useState(initial.firstName);
  const [last, setLast] = useState(initial.lastName);
  const [phone, setPhone] = useState(initial.phone);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const r = await send("/api/compte", "PATCH", { first_name: first, last_name: last, phone });
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    toast("Informations enregistrées.");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="card card-pad stack gap-m p-l account-card" aria-labelledby="account-profile-title">
      <span className="items-center justify-center fw-bold flex-none account-avatar" aria-hidden>{initials}</span>
      <div className="stack gap-xxs">
        <h2 id="account-profile-title" className="fs-l">Informations personnelles</h2>
        <span className="muted">{email}</span>
      </div>
      <div className="account-grid">
        <div className="field">
          <label className="label" htmlFor="account-first">Prénom</label>
          <input id="account-first" className="input" autoComplete="given-name" maxLength={80} value={first} onChange={(e) => setFirst(e.target.value)} />
        </div>
        <div className="field">
          <label className="label" htmlFor="account-last">Nom</label>
          <input id="account-last" className="input" autoComplete="family-name" maxLength={80} value={last} onChange={(e) => setLast(e.target.value)} />
        </div>
      </div>
      <div className="field">
        <label className="label" htmlFor="account-phone">Téléphone</label>
        <input id="account-phone" className="input" type="tel" autoComplete="tel" placeholder="+33612345678" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} />
      </div>
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      <div className="row justify-end">
        <button className="btn btn-primary" disabled={busy}>{busy && <Spinner size={14} />}Enregistrer</button>
      </div>
    </form>
  );
}

function EmailForm({ email, pendingEmail }: { email: string; pendingEmail: string | null }) {
  const { toast } = useToast();
  const [value, setValue] = useState(email);
  const [pending, setPending] = useState(pendingEmail);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const r = await send("/api/compte/email", "POST", { email: value });
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    setPending(value.trim().toLowerCase());
    toast("Lien de confirmation envoyé.");
  }

  return (
    <form onSubmit={submit} className="card card-pad stack gap-m p-l account-card" aria-labelledby="account-email-title">
      <div className="stack gap-xxs">
        <h2 id="account-email-title" className="fs-l">Adresse e-mail</h2>
        <span className="muted">C’est l’adresse qui reçoit vos liens de connexion. Le changement ne prend effet qu’après confirmation par e-mail.</span>
      </div>
      <div className="field">
        <label className="label" htmlFor="account-email">E-mail</label>
        <input id="account-email" className="input" type="email" required autoComplete="email" value={value} onChange={(e) => setValue(e.target.value)} />
      </div>
      {pending && <p className="alert alert-info" role="status">Un lien de confirmation a été envoyé. Ouvrez-le depuis la boîte de <strong>{pending}</strong>{`, et depuis celle de ${email} si Supabase vous le demande`}, pour valider le changement.</p>}
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      <div className="row justify-end">
        <button className="btn btn-primary" disabled={busy || value.trim().toLowerCase() === email.toLowerCase()}>{busy && <Spinner size={14} />}Changer l’adresse</button>
      </div>
    </form>
  );
}

function AiModelForm({ models, selected, effective, editable }: AiSettings) {
  const router = useRouter();
  const { toast } = useToast();
  const [value, setValue] = useState(selected);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const providers = [...new Set(models.map((m) => m.provider))];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const r = await send("/api/compte/ia", "PATCH", { ai_model: value || null });
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    toast("Modèle d'IA enregistré.");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="card card-pad stack gap-m p-l account-card" aria-labelledby="account-ai-title">
      <div className="stack gap-xxs">
        <h2 id="account-ai-title" className="fs-l">Modèle d’IA</h2>
        <span className="muted">Le modèle qui rédige vos plans, articles et textes pour les réseaux. Vos crédits ne changent pas.</span>
      </div>
      {models.length === 0 ? (
        <p className="alert alert-info" role="status">Aucun fournisseur d’IA n’est configuré sur ce serveur. Renseignez au moins une clé API dans la configuration.</p>
      ) : (
        <div className="field">
          <label className="label" htmlFor="account-ai">Modèle</label>
          <select id="account-ai" className="input" value={value} disabled={!editable || busy} onChange={(e) => setValue(e.target.value)}>
            <option value="">Par défaut du serveur{effective ? ` (${effective})` : ""}</option>
            {providers.map((provider) => (
              <optgroup key={provider} label={provider}>
                {models.filter((m) => m.provider === provider).map((m) => <option key={m.id} value={m.id}>{m.id}</option>)}
              </optgroup>
            ))}
          </select>
          {!editable && <span className="muted">Seul le titulaire du compte peut changer ce réglage.</span>}
        </div>
      )}
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {models.length > 0 && editable && (
        <div className="row justify-end">
          <button className="btn btn-primary" disabled={busy || value === selected}>{busy && <Spinner size={14} />}Enregistrer</button>
        </div>
      )}
    </form>
  );
}
