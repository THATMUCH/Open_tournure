"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useSession } from "@/lib/stores/session-store";
import { rowsFromList, rowsFromTable, type BulkRow } from "@/lib/bulk";

type Result = { ready: boolean; overflow: boolean; invalid: number; preview: BulkRow[]; estimate_usd: number; queued?: number; demo?: boolean };

export function BulkScreen() {
  const t = useTranslations("bulk");
  const activeId = useSession((s) => s.activeProfileId);
  const firstId = useSession((s) => s.profiles[0]?.id);
  const profileId = activeId ?? firstId;
  const [text, setText] = useState("matcha\ntea");
  const [titleTemplate, setTitleTemplate] = useState("{{keyword}}");
  const [name, setName] = useState("");
  const [rows, setRows] = useState<BulkRow[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function parse(kind: "list" | "csv") {
    const next = kind === "csv" ? rowsFromTable(text) : rowsFromList(text);
    setRows(next);
    setResult(null);
  }

  async function send(dry: boolean) {
    if (!profileId) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile_id: profileId,
          rows: rows.length ? rows : rowsFromList(text),
          dry_run: dry,
          schedule: true,
          template: { title: titleTemplate },
          save_as: name.trim() || undefined,
        }),
      });
      const data = (await res.json()) as Result & { error?: string };
      if (!res.ok) throw new Error(data.error);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="stack gap-m">
      <header className="stack gap-xxs">
        <h1 className="page-title">{t("title")}</h1>
        <p className="muted">{t("hint")}</p>
      </header>
      <textarea className="input" rows={8} value={text} onChange={(e) => setText(e.target.value)} aria-label={t("paste")} />
      <div className="row wrap gap-xs">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => parse("list")}>{t("parseList")}</button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => parse("csv")}>{t("parseCsv")}</button>
      </div>
      <label className="stack gap-xxs">
        <span className="label">{t("template")}</span>
        <input className="input" value={titleTemplate} onChange={(e) => setTitleTemplate(e.target.value)} />
      </label>
      <label className="stack gap-xxs">
        <span className="label">{t("save")}</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("savePlaceholder")} />
      </label>
      {rows.length > 0 && (
        <ul className="stack gap-xxs list-reset">
          {rows.slice(0, 8).map((row) => (
            <li key={row.line} className="row wrap justify-between gap-xs fs-s">
              <span>{row.line}. {row.keyword || t("missingKeyword")}</span>
              {row.errors.length > 0 && <span className="badge badge-warn">{row.errors.join(", ")}</span>}
            </li>
          ))}
        </ul>
      )}
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {result && (
        <div className="card card-pad stack gap-xs">
          <p>{t("estimate", { usd: result.estimate_usd, count: result.preview.length })}</p>
          {result.preview.map((row) => <p key={row.line} className="fs-s">{t("preview", { title: row.title })}</p>)}
          {result.queued ? <p className="hint">{t("queued", { count: result.queued })}</p> : null}
          {result.demo && <p className="hint">{t("demo")}</p>}
        </div>
      )}
      <div className="row wrap gap-xs">
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void send(true)}>{t("dry")}</button>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void send(false)}>{t("run")}</button>
      </div>
    </section>
  );
}
