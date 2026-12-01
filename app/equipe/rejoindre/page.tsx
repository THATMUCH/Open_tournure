"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Spinner } from "@/components/atoms/icons";
import type { InviteState } from "@/lib/team";

function Join() {
  const token = useSearchParams().get("token") ?? "";
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<{ state: InviteState; owner_name?: string | null } | null>(null);

  // On regarde l'état du jeton avant de proposer le bouton : déjà utilisé, expiré, ou déjà membre
  useEffect(() => {
    if (!token) return;
    fetch(`/api/equipe/invitation?token=${encodeURIComponent(token)}`).then(async (r) => { if (r.ok) setStatus(await r.json()); }).catch(() => undefined);
  }, [token]);

  async function join() {
    setBusy(true); setError("");
    const res = await fetch("/api/equipe/rejoindre", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) });
    const data = await res.json();
    if (!res.ok) { setError(data.error); setBusy(false); return; }
    router.push("/tableau-de-bord"); router.refresh();
  }

  return (
    <main className="auth-bg center-screen">
      <div className="card card-pad stack gap-s p-l auth-card">
        <div className="row gap-xs"><span className="logo-mark" aria-hidden>T</span><span className="logo-text">Tournure</span></div>
        {status?.state === "member" ? (
          <>
            <h1 className="fs-xl">Vous faites déjà partie de cette équipe.</h1>
            <Link className="btn btn-primary btn-lg" href="/tableau-de-bord">Aller au tableau de bord</Link>
          </>
        ) : status && status.state !== "valid" ? (
          <>
            <h1 className="fs-xl">{status.state === "used" ? "Cette invitation a déjà été utilisée." : status.state === "expired" ? "Cette invitation a expiré." : "Ce lien d’invitation est inconnu."}</h1>
            <p className="muted">Demandez une nouvelle invitation au propriétaire de l’équipe.</p>
            <Link className="btn btn-secondary btn-lg" href="/tableau-de-bord">Retour à Tournure</Link>
          </>
        ) : (
          <>
            <h1 className="fs-xl">{status?.owner_name ? `${status.owner_name} vous invite à rejoindre son équipe.` : "Vous êtes invité à rejoindre une équipe."}</h1>
            <p className="muted">Vous travaillerez sur les mêmes sites et articles que l’équipe, avec ses articles du mois.</p>
            {!token && <p className="alert alert-error" role="alert">Ce lien d’invitation est incomplet.</p>}
            {error && <p className="alert alert-error" role="alert">{error}</p>}
            <button className="btn btn-primary btn-lg" onClick={join} disabled={busy || !token}>{busy ? <Spinner size={16} /> : null}Rejoindre l’équipe</button>
          </>
        )}
      </div>
    </main>
  );
}

export default function Rejoindre() {
  return <Suspense><Join /></Suspense>;
}
