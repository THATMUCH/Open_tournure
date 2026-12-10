"use client";
import { useTranslations } from "next-intl";
import { ScoreRing } from "@/components/atoms/score-ring";
import type { GeoReport } from "@/lib/geo";

export function GeoPanel({ report, enabled, onToggle }: { report: GeoReport; enabled?: boolean; onToggle?: (value: boolean) => void }) {
  const t = useTranslations("geo");
  return (
    <section className="card card-pad stack gap-s" aria-labelledby="geo-title">
      <div className="row gap-s">
        <ScoreRing value={report.score} size={72} label={t("scoreValue", { score: report.score })} />
        <div className="stack gap-xxs">
          <p className="eyebrow">{t("eyebrow")}</p>
          <h2 id="geo-title" className="fs-m">{t("title")}</h2>
          <p className="hint">{t("proxy")}</p>
        </div>
      </div>
      <ul className="stack gap-xxs list-reset">
        {report.checks.map((check) => (
          <li key={check.id} className="row wrap justify-between gap-xs fs-s">
            <span>{t(check.id)}</span>
            <span className={`badge ${check.pass ? "badge-ok" : "badge-warn"}`}>{check.pass ? t("pass") : t("fail")}</span>
            {!check.pass && <span className="hint">{t(`fix_${check.id}`)}</span>}
          </li>
        ))}
      </ul>
      {onToggle && (
        <label className="row justify-between gap-sm">
          <span>{t("optimise")}</span>
          <button type="button" role="switch" className="switch" aria-checked={!!enabled} onClick={() => onToggle(!enabled)} />
        </label>
      )}
    </section>
  );
}
