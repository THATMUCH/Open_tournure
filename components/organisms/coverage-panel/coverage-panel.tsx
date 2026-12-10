"use client";
import { useTranslations } from "next-intl";
import { Spinner } from "@/components/atoms/icons";
import { ScoreRing } from "@/components/atoms/score-ring";
import type { CoverageReport } from "@/lib/coverage";
import type { SectionRewrite } from "@/lib/optimise";
import "./coverage-panel.css";

export function CoveragePanel({
  report,
  busy,
  suggestions,
  onOptimise,
  onAccept,
  onDismiss,
}: {
  report: CoverageReport | null;
  busy?: boolean;
  suggestions: SectionRewrite[];
  onOptimise?: () => void;
  onAccept?: (rewrite: SectionRewrite) => void;
  onDismiss?: (rewrite: SectionRewrite) => void;
}) {
  const t = useTranslations("coverage");
  if (!report) return null;
  return (
    <section className="card card-pad stack gap-s" aria-labelledby="coverage-title">
      <div className="row gap-s">
        <ScoreRing value={report.score} size={72} label={t("scoreValue", { score: report.score })} />
        <div className="stack gap-xxs">
          <p id="coverage-title" className="eyebrow">{t("eyebrow")}</p>
          <p className="fs-m fw-bold">{t("title")}</p>
          <p className="hint">{t("hint")}</p>
        </div>
      </div>
      {report.stuffing && <p className="alert alert-warn" role="status">{t("stuffing")}</p>}
      <ul className="stack gap-xxs list-reset">
        {report.terms.map((term) => (
          <li key={term.term} className="row wrap justify-between gap-xs fs-s">
            <span>{term.term}</span>
            <span className={`badge ${term.status === "ok" ? "badge-ok" : term.status === "over" ? "badge-warn" : "badge-neutral"}`}>
              {t(term.status, { count: term.count, min: term.min, max: term.max })}
            </span>
          </li>
        ))}
      </ul>
      {onOptimise && (
        <button type="button" className="btn btn-secondary btn-sm self-start" disabled={busy || !report.terms.some((term) => term.status === "missing" || term.status === "under")} onClick={onOptimise}>
          {busy ? <Spinner size={14} /> : null}{t("optimise")}
        </button>
      )}
      {suggestions.map((suggestion) => (
        <article key={suggestion.id} className="stack gap-xxs coverage-diff">
          <p className="fw-bold fs-s">{suggestion.heading}</p>
          <p className="hint">{t("before")}</p>
          <pre className="coverage-pre">{suggestion.before}</pre>
          <p className="hint">{t("after")}</p>
          <pre className="coverage-pre">{suggestion.after}</pre>
          <div className="row gap-xs">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => onAccept?.(suggestion)}>{t("accept")}</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onDismiss?.(suggestion)}>{t("dismiss")}</button>
          </div>
        </article>
      ))}
    </section>
  );
}
