"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Spinner } from "@/components/atoms/icons";
import { placeLink, type IndexedPage, type LinkSuggestion } from "@/lib/internal-links";

export function SiteIndexCard({ profileId }: { profileId: string }) {
  const t = useTranslations("links");
  const [pages, setPages] = useState<IndexedPage[]>([]);
  const [indexedAt, setIndexedAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    const res = await fetch(`/api/index?profile_id=${profileId}`);
    if (!res.ok) return;
    const data = (await res.json()) as { pages: IndexedPage[]; indexedAt: string | null };
    setPages(data.pages ?? []);
    setIndexedAt(data.indexedAt);
  }

  useEffect(() => { void load(); }, [profileId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function reindex() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/index", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile_id: profileId, action: "reindex" }) });
      const data = (await res.json()) as { pages?: IndexedPage[]; indexedAt?: string; error?: string };
      if (!res.ok) throw new Error(data.error);
      setPages(data.pages ?? []);
      setIndexedAt(data.indexedAt ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack gap-s">
      <div className="row wrap justify-between gap-sm">
        <span className="stack gap-xxs">
          <strong className="fs-m">{t("title")}</strong>
          <span className="hint">{indexedAt ? t("indexed", { date: new Date(indexedAt).toLocaleString() }) : t("never")}</span>
        </span>
        <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => void reindex()}>
          {busy ? <Spinner size={14} /> : null}{t("reindex")}
        </button>
      </div>
      <p className="hint">{t("hint")}</p>
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {pages.length > 0 && (
        <ul className="stack gap-xxs list-reset">
          {pages.slice(0, 8).map((page) => (
            <li key={page.url} className="row wrap justify-between gap-xs fs-s">
              <a href={page.url} target="_blank" rel="noreferrer">{page.title || page.url}</a>
              {page.priority && <span className="badge badge-ok">{t("priority")}</span>}
            </li>
          ))}
        </ul>
      )}
      {pages.length > 8 && <p className="hint">{t("more", { count: pages.length - 8 })}</p>}
    </div>
  );
}

export function SuggestLinks({ profileId, keyword, markdown, onApply }: {
  profileId: string;
  keyword: string;
  markdown: string;
  onApply: (markdown: string) => void;
}) {
  const t = useTranslations("links");
  const [busy, setBusy] = useState(false);
  const [items, setItems] = useState<LinkSuggestion[]>([]);
  const [error, setError] = useState("");

  async function suggest() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/index", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile_id: profileId, action: "suggest", markdown, keyword }),
      });
      const data = (await res.json()) as { suggestions?: LinkSuggestion[]; error?: string };
      if (!res.ok) throw new Error(data.error);
      setItems(data.suggestions ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card card-pad stack gap-s">
      <div className="row wrap justify-between gap-sm">
        <strong className="fs-m">{t("suggest")}</strong>
        <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => void suggest()}>
          {busy ? <Spinner size={14} /> : null}{t("suggest")}
        </button>
      </div>
      <p className="hint">{t("suggestHint")}</p>
      {error && <p className="alert alert-error">{error}</p>}
      {items.map((item) => (
        <div key={item.url} className="row wrap justify-between gap-xs fs-s">
          <span>{item.anchor}</span>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onApply(placeLink(markdown, item))}>{t("insert")}</button>
        </div>
      ))}
    </section>
  );
}
