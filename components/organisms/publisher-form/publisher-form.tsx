"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";

const KINDS = ["ghost", "webhook", "webflow", "shopify", "wix"] as const;

export function PublisherForm({ profileId }: { profileId: string }) {
  const t = useTranslations("publishers");
  const [kind, setKind] = useState<(typeof KINDS)[number]>("ghost");
  const [siteUrl, setSiteUrl] = useState("");
  const [secret, setSecret] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/connexions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, profile_id: profileId, site_url: siteUrl, secret, publish_mode: "draft" }),
      });
      const data = (await res.json()) as { error?: string; ok?: boolean };
      if (!res.ok) throw new Error(data.error);
      setMessage(t("saved"));
      setSecret("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card card-pad stack gap-s" onSubmit={(event) => void save(event)}>
      <h2 className="fs-m">{t("title")}</h2>
      <p className="hint">{t("hint")}</p>
      <label className="stack gap-xxs">
        <span className="label">{t("target")}</span>
        <select className="input" value={kind} onChange={(e) => setKind(e.target.value as (typeof KINDS)[number])}>
          {KINDS.map((item) => <option key={item} value={item}>{t(item)}</option>)}
        </select>
      </label>
      <label className="stack gap-xxs">
        <span className="label">{t("url")}</span>
        <input className="input" value={siteUrl} onChange={(e) => setSiteUrl(e.target.value)} required />
      </label>
      <label className="stack gap-xxs">
        <span className="label">{t("secret")}</span>
        <input className="input" type="password" value={secret} onChange={(e) => setSecret(e.target.value)} required />
      </label>
      <button className="btn btn-primary btn-sm self-start" disabled={busy} type="submit">{t("testAndSave")}</button>
      {message && <p className="hint" role="status">{message}</p>}
    </form>
  );
}
