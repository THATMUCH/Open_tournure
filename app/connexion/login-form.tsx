"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import "./login-form.css";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const supabase = createClient();
    const envSite = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
    // Keep local redirects on the active browser host (localhost vs 127.0.0.1) so the PKCE cookie matches.
    const site = envSite && /^https?:\/\//.test(envSite) && !/localhost|127\.0\.0\.1|0\.0\.0\.0/.test(envSite)
      ? envSite
      : window.location.origin;
    const next = new URLSearchParams(window.location.search).get("next") ?? "";
    const dest = next.startsWith("/") && !next.startsWith("//") ? `?next=${encodeURIComponent(next)}` : "";
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${site}/auth/callback${dest}` } });
    if (error) { setError(error.message); setState("error"); } else setState("sent");
  }

  return (
    <main className="auth-bg center-screen">
      <div className="card card-pad stack gap-m p-l auth-card">
        <div className="login-rainbow" aria-hidden />
        <div className="row gap-xs">
          <span className="logo-mark" aria-hidden>T</span>
          <span className="logo-text">Tournure</span>
        </div>
        <div className="stack gap-xs">
          <h1 className="fs-xl">Des articles qui sonnent comme vous.</h1>
          <p className="muted">Entrez votre e-mail : nous vous envoyons un lien de connexion, sans mot de passe.</p>
        </div>
        {state === "sent" ? (
          <div className="alert alert-info" role="status">
            <strong>Vérifiez votre boîte mail.</strong>
            <span>Le lien de connexion vient d’être envoyé à {email}.</span>
          </div>
        ) : (
          <form onSubmit={submit} className="stack gap-s">
            <div className="field">
              <label className="label" htmlFor="email">Adresse e-mail</label>
              <input id="email" className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            {state === "error" && <p className="alert alert-error" role="alert">{error}</p>}
            <button className="btn btn-primary btn-lg" disabled={state === "sending"}>
              {state === "sending" ? "Envoi…" : "Recevoir mon lien"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
