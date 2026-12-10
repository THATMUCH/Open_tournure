"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { JsonLdPanel } from "@/components/organisms/jsonld-panel/jsonld-panel";
import { GeoPanel } from "@/components/organisms/geo-panel/geo-panel";
import { FactsPanel } from "@/components/organisms/facts-panel/facts-panel";
import { geoReport } from "@/lib/geo";
import { CoveragePanel } from "@/components/organisms/coverage-panel/coverage-panel";
import { contentTypes } from "@/lib/content-types";
import { demoFacts } from "@/lib/facts";
import { SerpBriefPanel } from "@/components/organisms/serp-brief/serp-brief";
import { scoreCoverage, termsFromBrief } from "@/lib/coverage";
import { suggestRewrites } from "@/lib/optimise";
import { demoPages } from "@/lib/internal-links";
import { demoBrief } from "@/lib/serp-fixtures";

/** Renders the new panels with canned data so a reviewer can see them without signing in. */
export function PreviewGallery() {
  const t = useTranslations("serp");
  const [added, setAdded] = useState<string[]>([]);
  const [markdown, setMarkdown] = useState("Le matcha se prépare avec de l'eau chaude.\n\n## Préparer le thé\n\nFouettez jusqu'à obtenir une mousse fine.\n");
  const brief = demoBrief("thé matcha bienfaits", "fr", "fr");
  const report = scoreCoverage(markdown, termsFromBrief(brief, "fr"), "fr");
  const [suggestions, setSuggestions] = useState(() => suggestRewrites(markdown, report.terms, "fr").slice(0, 1));
  return (
    <main className="stack gap-m" style={{ maxWidth: 880, margin: "2rem auto", padding: "0 1rem" }}>
      <TokenPreview />
      <SpendPreview />
      <RefreshPreview />
      <PublisherPreview />
      <BulkPreview />
      <CannibalPreview />
      <ContentTypePreview />
      <JsonLdPanel title="Le matcha" description="Guide" markdown={"## Questions fréquentes\n\n### Quelle dose ?\nDeux grammes.\n"} language="fr" keyword="matcha" author={{ name: "Camille" }} />
      <header className="stack gap-xxs">
        <p className="eyebrow">{t("demo")}</p>
        <h1 className="page-title">{t("title")}</h1>
      </header>
      <SerpBriefPanel
        brief={brief}
        onLoad={() => undefined}
        added={(text) => added.includes(text.toLowerCase())}
        onAddHeading={(text) => setAdded((list) => list.includes(text.toLowerCase()) ? list : [...list, text.toLowerCase()])}
      />
      <GeoPanel report={geoReport("Le matcha est une poudre. Cette phrase reste trop courte pour une réponse.", "fr", { keyword: "matcha", author: "Camille" })} enabled={false} onToggle={() => undefined} />
      <FactsPreview />
      <QueuePreview />
      <LinksPreview />
      <CoveragePanel
        report={report}
        suggestions={suggestions}
        onOptimise={() => setSuggestions(suggestRewrites(markdown, report.terms, "fr").slice(0, 1))}
        onAccept={(rewrite) => {
          setMarkdown(rewrite.after);
          setSuggestions([]);
        }}
        onDismiss={() => setSuggestions([])}
      />
    </main>
  );
}

function TokenPreview() {
  const t = useTranslations("tokens");
  return (
    <section className="card card-pad stack gap-xs">
      <h2 className="fs-m">{t("title")}</h2>
      <p className="hint">{t("intro")}</p>
      <p className="fs-s">Automation · trn_demo… · {t("active")}</p>
    </section>
  );
}

function SpendPreview() {
  const t = useTranslations("spend");
  return (
    <section className="card card-pad stack gap-xs">
      <h2 className="fs-m">{t("title")}</h2>
      <p className="hint">{t("intro")}</p>
      <p className="fs-s">{t("month")}: $0.00</p>
      <p className="fs-s">{t("articleLine", { models: "demo-local", tokens: 0, cost: "$0.00" })}</p>
    </section>
  );
}

function RefreshPreview() {
  const t = useTranslations("refresh");
  return (
    <section className="card card-pad stack gap-xs">
      <h2 className="fs-m">{t("title")}</h2>
      <p className="hint">{t("demo")}</p>
      <p className="fs-s">Guide du matcha · 40 / 120 · {t("position", { position: 11 })}</p>
      <span className="badge badge-warn">{t("decay")} · {t("striking")}</span>
    </section>
  );
}

function PublisherPreview() {
  const t = useTranslations("publishers");
  return (
    <section className="card card-pad stack gap-xs">
      <h2 className="fs-m">{t("title")}</h2>
      <p className="hint">{t("hint")}</p>
      <p className="fs-s">{t("ghost")} · {t("webhook")} · {t("webflow")} · {t("shopify")} · {t("wix")}</p>
      <button type="button" className="btn btn-primary btn-sm self-start">{t("testAndSave")}</button>
    </section>
  );
}

function BulkPreview() {
  const t = useTranslations("bulk");
  return (
    <section className="card card-pad stack gap-xs">
      <h2 className="fs-m">{t("title")}</h2>
      <p className="hint">{t("hint")}</p>
      <p>{t("estimate", { usd: "0.06", count: 2 })}</p>
      <p className="fs-s">{t("preview", { title: "matcha" })}</p>
      <p className="hint">{t("demo")}</p>
    </section>
  );
}

function CannibalPreview() {
  const t = useTranslations("cannibal");
  return (
    <section className="card card-pad stack gap-xs">
      <h2 className="fs-m">{t("title")}</h2>
      <p className="alert alert-warn">{t("close", { title: "Bienfaits du thé matcha" })} {t("open")}. <span className="hint">{t("refresh")}</span></p>
      <p className="hint">{t("query", { query: "thé matcha", count: 2 })}</p>
      <p className="alert alert-warn">{t("overlap")}</p>
    </section>
  );
}

function ContentTypePreview() {
  const t = useTranslations("contentTypes");
  const [type, setType] = useState("howto");
  return (
    <section className="card card-pad stack gap-xs">
      <label className="label" htmlFor="preview-type">{t("label")}</label>
      <select id="preview-type" className="input" value={type} onChange={(e) => setType(e.target.value)}>
        {contentTypes.map((item) => <option key={item} value={item}>{t(item)}</option>)}
      </select>
      <p className="hint">{t("suggested")}</p>
    </section>
  );
}

function FactsPreview() {
  const [facts, setFacts] = useState(demoFacts("thé matcha", "fr"));
  return <FactsPanel facts={facts} onChange={setFacts} markdown={"Environ 40% des équipes sautent la relecture. Une étude de 2014 est encore citée."} />;
}

function QueuePreview() {
  const t = useTranslations("queue");
  return (
    <section className="card card-pad stack gap-s">
      <div className="row wrap justify-between gap-sm">
        <div className="stack gap-xxs">
          <h2 className="fs-m">{t("title")}</h2>
          <p className="hint">{t("hint")}</p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm">{t("run")}</button>
      </div>
      <p>{t("forceReview")}</p>
      <ul className="stack gap-xxs list-reset fs-s">
        <li className="row justify-between"><span>{t("publish")}</span><span className="badge badge-neutral">{t("queued")}</span></li>
        <li className="row justify-between"><span>{t("produce")}</span><span className="badge badge-ok">{t("running")}</span></li>
        <li className="row justify-between"><span>{t("publish")}</span><span className="badge badge-warn">{t("statusFailed")}</span></li>
      </ul>
    </section>
  );
}

function LinksPreview() {
  const t = useTranslations("links");
  const pages = demoPages("https://marque.example", "fr");
  return (
    <section className="card card-pad stack gap-s">
      <div className="row wrap justify-between gap-sm">
        <strong className="fs-m">{t("title")}</strong>
        <button type="button" className="btn btn-secondary btn-sm">{t("reindex")}</button>
      </div>
      <p className="hint">{t("hint")}</p>
      <p className="hint">{t("indexed", { date: "9 Dec 2026, 12:00" })}</p>
      <ul className="stack gap-xxs list-reset">
        {pages.map((page) => (
          <li key={page.url} className="row wrap justify-between gap-xs fs-s">
            <span>{page.title}</span>
            {page.priority && <span className="badge badge-ok">{t("priority")}</span>}
          </li>
        ))}
      </ul>
      <p className="fw-bold fs-s">{t("suggest")}</p>
      <p className="hint">{t("suggestHint")}</p>
    </section>
  );
}
