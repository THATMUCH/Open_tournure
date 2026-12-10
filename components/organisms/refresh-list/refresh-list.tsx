"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { RefreshItem } from "@/lib/refresh";

export function RefreshList({ profileId }: { profileId: string }) {
  const t = useTranslations("refresh");
  const [hidden, setHidden] = useState(false);
  const [demo, setDemo] = useState(false);
  const [items, setItems] = useState<RefreshItem[]>([]);
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    void fetch(`/api/refresh?profile_id=${profileId}`).then(async (res) => {
      if (!res.ok) return;
      const data = (await res.json()) as { hidden: boolean; demo?: boolean; items: RefreshItem[] };
      setHidden(data.hidden);
      setDemo(Boolean(data.demo));
      setItems(data.items ?? []);
    }).catch(() => undefined);
  }, [profileId]);

  async function importUrl(event: React.FormEvent) {
    event.preventDefault();
    const res = await fetch("/api/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile_id: profileId, action: "import", url }),
    });
    const data = (await res.json()) as { id?: string; error?: string };
    setMessage(data.id ? t("imported") : (data.error ?? t("failed")));
  }

  if (hidden) {
    return (
      <section className="card card-pad stack gap-xxs">
        <h2 className="fs-m">{t("title")}</h2>
        <p className="hint">{t("hidden")}</p>
      </section>
    );
  }

  return (
    <section className="card card-pad stack gap-s">
      <h2 className="fs-m">{t("title")}</h2>
      {demo && <p className="hint">{t("demo")}</p>}
      <ul className="stack gap-xxs list-reset">
        {items.map((item) => (
          <li key={item.url} className="row wrap justify-between gap-xs fs-s">
            <span>{item.title}</span>
            <span className="hint">{item.clicks} / {item.previousClicks} · {t("position", { position: item.position })}</span>
            <span className="badge badge-warn">{item.reasons.map((reason) => t(reason)).join(" · ")}</span>
          </li>
        ))}
      </ul>
      <form className="row wrap gap-xs" onSubmit={(event) => void importUrl(event)}>
        <input className="input grow" value={url} onChange={(e) => setUrl(e.target.value)} placeholder={t("importPlaceholder")} aria-label={t("importPlaceholder")} />
        <button className="btn btn-secondary btn-sm" type="submit">{t("import")}</button>
      </form>
      {message && <p className="hint">{message}</p>}
      <Link className="fs-s" href="/contenu">{t("openContent")}</Link>
    </section>
  );
}
