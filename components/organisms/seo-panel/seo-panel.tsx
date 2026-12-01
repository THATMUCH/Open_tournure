"use client";
import { useLocale, useTranslations } from "next-intl";
import { ScoreRing, scoreTone } from "../../atoms/score-ring";
import { Spinner } from "../../atoms/icons";
import { intlTag } from "@/i18n/config";
import type { SeoReport } from "@/lib/seo";
import "./seo-panel.css";
import { ProgressBar } from "../../atoms/progress-bar";

export function SeoPanel({ report, target, live, onRewrite, rewriting }: {
  report: SeoReport; target: number; live?: boolean;
  onRewrite?: (excerpt: string) => void; rewriting?: string | null;
}) {
  const t = useTranslations("seo");
  const locale = useLocale();
  const num = (n: number) => n.toLocaleString(intlTag(locale));
  // Under 80 words the score is not meaningful yet.
  const waiting = report.words < 80;
  const label = waiting ? t("waiting") : report.score >= 80 ? t("good") : report.score >= 60 ? t("ok") : t("building");
  const metrics = [
    { label: t("length"), value: t("words", { count: num(report.words) }), w: Math.min(100, (report.words / target) * 100), note: t("lengthGoal", { count: num(target) }) },
    { label: t("density"), value: waiting ? "—" : `${num(report.density)} %`, w: Math.min(100, (report.density / 2) * 100), note: t("densityNote") },
    { label: t("readability"), value: waiting ? "—" : report.readabilityLabel, w: waiting ? 0 : report.readability, note: waiting ? t("readabilityLater") : t("readabilityIndex", { score: report.readability }) },
    { label: t("headings"), value: t("headingsValue", { count: report.h2 }), w: Math.min(100, report.h2 * 25), note: waiting ? t("headingsLater") : report.keywordInIntro ? t("keywordInIntro") : t("keywordMissingIntro") },
  ];
  const alerts = waiting ? [] : report.alerts;
  const textAlerts = alerts.filter((a) => a.excerpt);
  const otherAlerts = alerts.filter((a) => !a.excerpt);

  return (
    <>
      <div className="card card-pad stack gap-s">
        <div className="row gap-s" aria-live="polite">
          <ScoreRing value={waiting ? 0 : report.score} size={92} label={waiting ? t("scorePending") : t("scoreValue", { score: report.score })} />
          <div className="stack gap-xxs">
            <p className="eyebrow">{t("scoreTitle")}</p>
            <p className={`display fs-l ${waiting ? "muted" : scoreTone(report.score)}`}>{label}</p>
            <p className="hint">{live ? t("live") : t("onEdit")}</p>
          </div>
        </div>
        <ul className="stack gap-s list-reset">
          {metrics.map((m) => (
            <li key={m.label} className="stack gap-xxs">
              <div className="row justify-between gap-sm fs-s"><span className="muted">{m.label}</span><strong>{m.value}</strong></div>
              <ProgressBar value={m.w} />
              <span className="hint">{m.note}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="card card-pad stack gap-sm">
        <h2 className="fs-m">{t("alerts")}</h2>
        {!report.alerts.length && <p className="hint">{t("clear")}</p>}
        {textAlerts.slice(0, 4).map((a, i) => (
          <div key={i} className="alert alert-warn reveal">
            <strong className="text-warning">{a.kind === "generic" ? t("genericTitle") : t("avoidedTitle")}</strong>
            <span className="read fs-s seo-panel-quote">{locale === "en" ? `"${a.excerpt!.slice(0, 140)}${a.excerpt!.length > 140 ? "…" : ""}"` : `« ${a.excerpt!.slice(0, 140)}${a.excerpt!.length > 140 ? "…" : ""} »`}</span>
            <span className="fs-xs">{a.message}</span>
            {onRewrite && (
              <button type="button" className="btn btn-primary btn-sm self-start" disabled={!!rewriting} onClick={() => onRewrite(a.excerpt!)}>
                {rewriting === a.excerpt ? <Spinner size={14} /> : null}{t("rewrite")}
              </button>
            )}
          </div>
        ))}
        {otherAlerts.map((a, i) => <p key={`o${i}`} className="hint muted">{a.message}</p>)}
      </div>
    </>
  );
}
