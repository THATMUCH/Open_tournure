"use client";
import { useEffect, useMemo, useState } from "react";
import { scoreCoverage, termsFromBrief } from "@/lib/coverage";
import { applyRewrite, type SectionRewrite } from "@/lib/optimise";
import type { ContentLanguage } from "@/lib/content-language";
import type { SerpBrief } from "@/lib/serp";
import { CoveragePanel } from "./coverage-panel";

export function CoverageAside({
  markdown,
  keyword,
  profileId,
  language,
  brief,
  onApply,
}: {
  markdown: string;
  keyword: string;
  profileId: string;
  language: ContentLanguage;
  brief?: SerpBrief | null;
  onApply: (markdown: string) => void;
}) {
  const [loaded, setLoaded] = useState<SerpBrief | null>(brief ?? null);
  const [busy, setBusy] = useState(false);
  const [suggestions, setSuggestions] = useState<SectionRewrite[]>([]);

  useEffect(() => { if (brief) setLoaded(brief); }, [brief]);

  useEffect(() => {
    if (brief || !keyword.trim()) return;
    let cancelled = false;
    void fetch("/api/articles/serp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile_id: profileId, keyword, language }),
    }).then(async (res) => {
      if (!res.ok || cancelled) return;
      const data = (await res.json()) as SerpBrief;
      if (!cancelled && data.results?.length) setLoaded(data);
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [brief, keyword, language, profileId]);

  const report = useMemo(() => {
    const targets = termsFromBrief(loaded, language);
    if (!targets.length) return null;
    return scoreCoverage(markdown, targets, language);
  }, [loaded, language, markdown]);

  async function optimise() {
    if (!report) return;
    setBusy(true);
    try {
      const res = await fetch("/api/articles/optimiser", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile_id: profileId, markdown, language, terms: report.terms }),
      });
      const data = (await res.json()) as { suggestions?: SectionRewrite[]; error?: string };
      if (!res.ok) throw new Error(data.error);
      setSuggestions(data.suggestions ?? []);
    } catch {
      setSuggestions([]);
    } finally {
      setBusy(false);
    }
  }

  if (!report) return null;
  return (
    <CoveragePanel
      report={report}
      busy={busy}
      suggestions={suggestions}
      onOptimise={() => void optimise()}
      onAccept={(rewrite) => {
        onApply(applyRewrite(markdown, rewrite));
        setSuggestions((list) => list.filter((item) => item.id !== rewrite.id));
      }}
      onDismiss={(rewrite) => setSuggestions((list) => list.filter((item) => item.id !== rewrite.id))}
    />
  );
}
