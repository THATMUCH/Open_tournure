"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

type Site = { id: string; name: string; spend_limit_usd: number | null };
type Report = {
  month_usd: number;
  by_provider: { provider: string; usd: number }[];
  by_site: { profile_id: string | null; usd: number; tokens: number }[];
};

function money(value: number) {
  return `$${value.toFixed(2)}`;
}

export function SpendPanel({ sites }: { sites: Site[] }) {
  const t = useTranslations("spend");
  const [report, setReport] = useState<Report | null>(null);
  const [caps, setCaps] = useState<Record<string, string>>(() => Object.fromEntries(sites.map((site) => [site.id, site.spend_limit_usd == null ? "" : String(site.spend_limit_usd)])));
  const [message, setMessage] = useState("");

  useEffect(() => {
    void fetch("/api/usage").then(async (res) => {
      if (res.ok) setReport((await res.json()) as Report);
    }).catch(() => undefined);
  }, []);

  async function save(profileId: string) {
    const raw = caps[profileId]?.trim();
    const spend_limit_usd = raw ? Number(raw) : null;
    const res = await fetch("/api/usage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile_id: profileId, spend_limit_usd: spend_limit_usd && spend_limit_usd > 0 ? spend_limit_usd : null }),
    });
    setMessage(res.ok ? t("saved") : t("failed"));
  }

  return (
    <section className="card card-pad stack gap-s">
      <h2 className="fs-l">{t("title")}</h2>
      <p className="hint">{t("intro")}</p>
      <p className="fs-m">{t("month")}: {report ? money(report.month_usd) : "…"}</p>
      <ul className="stack gap-xxs list-reset">
        {(report?.by_provider ?? []).map((row) => (
          <li key={row.provider} className="fs-s">{row.provider}: {money(row.usd)}</li>
        ))}
      </ul>
      <ul className="stack gap-xs list-reset">
        {sites.map((site) => {
          const spent = report?.by_site.find((row) => row.profile_id === site.id);
          return (
            <li key={site.id} className="row wrap gap-xs items-center">
              <span className="fs-s grow">{site.name} · {money(spent?.usd ?? 0)} · {t("tokens", { count: spent?.tokens ?? 0 })}</span>
              <input className="input" inputMode="decimal" aria-label={t("capLabel", { site: site.name })} value={caps[site.id] ?? ""} onChange={(e) => setCaps({ ...caps, [site.id]: e.target.value })} placeholder={t("capPlaceholder")} />
              <button className="btn btn-secondary btn-sm" type="button" onClick={() => void save(site.id)}>{t("saveCap")}</button>
            </li>
          );
        })}
      </ul>
      {message && <p className="hint">{message}</p>}
    </section>
  );
}

export function ArticleSpend({ articleId }: { articleId: string }) {
  const t = useTranslations("spend");
  const [lines, setLines] = useState<{ model: string; tokens_in: number; tokens_out: number; cost_usd: number }[]>([]);
  useEffect(() => {
    void fetch(`/api/usage?article_id=${articleId}`).then(async (res) => {
      if (!res.ok) return;
      const data = (await res.json()) as { calls: typeof lines };
      setLines(data.calls ?? []);
    }).catch(() => undefined);
  }, [articleId]);
  if (!lines.length) return <p className="hint">{t("articleEmpty")}</p>;
  const cost = lines.reduce((sum, line) => sum + Number(line.cost_usd), 0);
  const tokens = lines.reduce((sum, line) => sum + line.tokens_in + line.tokens_out, 0);
  const models = [...new Set(lines.map((line) => line.model))].join(", ");
  return <p className="hint">{t("articleLine", { models, tokens, cost: money(cost) })}</p>;
}
