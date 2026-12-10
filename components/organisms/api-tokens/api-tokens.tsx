"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

type TokenRow = { id: string; name: string; prefix: string; created_at: string; revoked_at: string | null };

export function ApiTokens() {
  const t = useTranslations("tokens");
  const [rows, setRows] = useState<TokenRow[]>([]);
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    const res = await fetch("/api/compte/tokens");
    if (!res.ok) return;
    const data = (await res.json()) as { tokens: TokenRow[] };
    setRows(data.tokens ?? []);
  }

  useEffect(() => { void load(); }, []);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setMessage("");
    const res = await fetch("/api/compte/tokens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = (await res.json()) as { token?: string; error?: string };
    if (!res.ok || !data.token) { setMessage(data.error ?? t("failed")); return; }
    setFresh(data.token);
    setName("");
    await load();
  }

  async function revoke(id: string) {
    const res = await fetch("/api/compte/tokens", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    setMessage(res.ok ? t("revoked") : t("failed"));
    await load();
  }

  return (
    <section className="card card-pad stack gap-s">
      <h2 className="fs-l">{t("title")}</h2>
      <p className="hint">{t("intro")}</p>
      <form className="row wrap gap-xs" onSubmit={(event) => void create(event)}>
        <input className="input grow" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("namePlaceholder")} aria-label={t("namePlaceholder")} maxLength={80} />
        <button className="btn btn-secondary btn-sm" type="submit">{t("create")}</button>
      </form>
      {fresh && <p className="alert">{t("once")}<br /><code>{fresh}</code></p>}
      <ul className="stack gap-xxs list-reset">
        {rows.map((row) => (
          <li key={row.id} className="row wrap justify-between gap-xs fs-s">
            <span>{row.name} · {row.prefix}…</span>
            <span className="hint">{row.revoked_at ? t("revokedState") : t("active")}</span>
            {!row.revoked_at && <button className="btn btn-secondary btn-sm" type="button" onClick={() => void revoke(row.id)}>{t("revoke")}</button>}
          </li>
        ))}
      </ul>
      {message && <p className="hint">{message}</p>}
    </section>
  );
}
