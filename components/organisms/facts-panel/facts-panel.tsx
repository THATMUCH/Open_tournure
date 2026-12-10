"use client";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { factCheck, type Fact, type FactFlag } from "@/lib/facts";

export function FactsPanel({
  facts,
  onChange,
  markdown,
  onCheck,
}: {
  facts: Fact[];
  onChange: (facts: Fact[]) => void;
  markdown?: string;
  onCheck?: (flags: FactFlag[]) => void;
}) {
  const t = useTranslations("facts");
  const [style, setStyle] = useState<"section" | "inline">("section");
  const [flags, setFlags] = useState<FactFlag[]>([]);
  const approved = useMemo(() => facts.filter((f) => f.status === "approved").length, [facts]);

  function setStatus(id: string, status: Fact["status"]) {
    onChange(facts.map((fact) => {
      if (fact.id !== id) return fact;
      return { ...fact, status: fact.origin === "brand" ? "approved" : status };
    }));
  }

  return (
    <section className="card card-pad stack gap-s" aria-labelledby="facts-title">
      <div className="stack gap-xxs">
        <p className="eyebrow">{t("eyebrow")}</p>
        <h2 id="facts-title" className="fs-m">{t("title")}</h2>
        <p className="hint">{t("hint", { count: approved })}</p>
      </div>
      <label className="row wrap gap-xs fs-s">
        <span>{t("citation")}</span>
        <select className="input" value={style} onChange={(e) => setStyle(e.target.value === "inline" ? "inline" : "section")} aria-label={t("citation")}>
          <option value="section">{t("section")}</option>
          <option value="inline">{t("inline")}</option>
        </select>
      </label>
      <ul className="stack gap-xs list-reset">
        {facts.map((fact) => (
          <li key={fact.id} className="stack gap-xxs">
            <span className="fs-s">{fact.text}</span>
            <span className="hint">{fact.date}{fact.url ? ` · ${fact.url}` : ""} · {fact.origin === "brand" ? t("brand") : t("web")}</span>
            {fact.origin === "web" && (
              <span className="row gap-xs">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStatus(fact.id, "approved")}>{t("approve")}</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStatus(fact.id, "rejected")}>{t("reject")}</button>
                <span className="badge badge-neutral">{t(fact.status)}</span>
              </span>
            )}
          </li>
        ))}
      </ul>
      {markdown !== undefined && (
        <button type="button" className="btn btn-secondary btn-sm self-start" onClick={() => { const next = factCheck(markdown, facts); setFlags(next); onCheck?.(next); }}>
          {t("check")}
        </button>
      )}
      {flags.map((flag) => (
        <p key={flag.excerpt} className="alert alert-warn" id={`fact-${flag.reason}`}>
          <strong>{flag.reason === "old" ? t("old") : t("unsupported")}</strong>
          <span className="fs-s">{flag.excerpt}</span>
        </p>
      ))}
      <input type="hidden" name="citation" value={style} />
    </section>
  );
}
