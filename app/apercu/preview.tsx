"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { CoveragePanel } from "@/components/organisms/coverage-panel/coverage-panel";
import { SerpBriefPanel } from "@/components/organisms/serp-brief/serp-brief";
import { scoreCoverage, termsFromBrief } from "@/lib/coverage";
import { suggestRewrites } from "@/lib/optimise";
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
