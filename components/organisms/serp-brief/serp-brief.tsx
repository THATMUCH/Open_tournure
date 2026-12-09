"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Spinner } from "@/components/atoms/icons";
import type { SerpBrief } from "@/lib/serp";
import "./serp-brief.css";

export function SerpBriefPanel({
  brief,
  loading,
  error,
  onLoad,
  onAddHeading,
  added,
}: {
  brief: SerpBrief | null;
  loading?: boolean;
  error?: string;
  onLoad: () => void;
  onAddHeading?: (text: string, level: 2 | 3) => void;
  added?: (text: string) => boolean;
}) {
  const t = useTranslations("serp");
  const [open, setOpen] = useState<string | null>(null);
  const notice = brief?.notice;

  return (
    <section className="card card-pad stack gap-s serp-brief" aria-labelledby="serp-title">
      <div className="row wrap justify-between items-end gap-sm">
        <div className="stack gap-xxs">
          <p id="serp-title" className="eyebrow">{t("eyebrow")}</p>
          <h2 className="fs-m">{t("title")}</h2>
          <p className="hint">{t("hint")}</p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" disabled={loading} onClick={onLoad}>
          {loading ? <Spinner size={14} /> : null}
          {brief ? t("refresh") : t("load")}
        </button>
      </div>

      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {notice === "unconfigured" && <p className="hint">{t("unconfigured")}</p>}
      {notice === "demo" && <p className="hint">{t("demo")}</p>}
      {notice === "error" && <p className="hint">{t("error")}</p>}
      {notice === "live" && brief?.cached && <p className="hint">{t("cached")}</p>}

      {brief && brief.results.length > 0 && (
        <>
          {brief.suggestedLength && (
            <p className="fs-s">{t("length", { count: brief.suggestedLength })}</p>
          )}
          <ol className="stack gap-xs list-reset serp-brief-list">
            {brief.results.map((r) => (
              <li key={r.url} className="stack gap-xxs serp-brief-item">
                <div className="row wrap justify-between gap-xs">
                  <a href={r.url} target="_blank" rel="noreferrer" className="fw-bold fs-s">{r.position}. {r.title}</a>
                  {typeof r.wordCount === "number" && <span className="badge badge-neutral">{t("words", { count: r.wordCount })}</span>}
                </div>
                <span className="hint serp-brief-url">{r.url}</span>
                {r.headings.length > 0 && (
                  <button type="button" className="btn btn-ghost btn-sm self-start" onClick={() => setOpen(open === r.url ? null : r.url)}>
                    {open === r.url ? t("hideOutline") : t("showOutline")}
                  </button>
                )}
                {open === r.url && (
                  <ul className="stack gap-xxs list-reset">
                    {r.headings.map((h) => (
                      <li key={`${h.level}-${h.text}`} className={`row justify-between gap-xs fs-s${h.level === 3 ? " serp-brief-h3" : ""}`}>
                        <span><span className="hint">H{h.level}</span> {h.text}</span>
                        {onAddHeading && (
                          added?.(h.text)
                            ? <span className="badge badge-ok">{t("added")}</span>
                            : <button type="button" className="btn btn-secondary btn-sm" onClick={() => onAddHeading(h.text, h.level)}>{t("add")}</button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
          {brief.paa.length > 0 && (
            <div className="stack gap-xxs">
              <p className="eyebrow">{t("paa")}</p>
              {brief.paa.map((q) => (
                <div key={q} className="row justify-between gap-xs fs-s">
                  <span>{q}</span>
                  {onAddHeading && (
                    added?.(q)
                      ? <span className="badge badge-ok">{t("added")}</span>
                      : <button type="button" className="btn btn-secondary btn-sm" onClick={() => onAddHeading(q, 3)}>{t("add")}</button>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
