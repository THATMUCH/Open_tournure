"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { SerpBriefPanel } from "@/components/organisms/serp-brief/serp-brief";
import { demoBrief } from "@/lib/serp-fixtures";

/** Renders the new panels with canned data so a reviewer can see them without signing in. */
export function PreviewGallery() {
  const t = useTranslations("serp");
  const [added, setAdded] = useState<string[]>([]);
  const brief = demoBrief("thé matcha bienfaits", "fr", "fr");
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
    </main>
  );
}
