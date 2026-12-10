"use client";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { buildJsonLd, validateJsonLd, type JsonLdAuthor } from "@/lib/jsonld";
import type { ContentLanguage } from "@/lib/content-language";

export function JsonLdPanel({ title, description, markdown, language, keyword, url, author }: {
  title: string;
  description?: string | null;
  markdown: string;
  language: ContentLanguage;
  keyword?: string;
  url?: string | null;
  author?: JsonLdAuthor;
}) {
  const t = useTranslations("jsonld");
  const generated = useMemo(() => JSON.stringify(buildJsonLd({ title, description, markdown, language, keyword, url, author }), null, 2), [title, description, markdown, language, keyword, url, author]);
  const [text, setText] = useState(generated);
  const errors = useMemo(() => {
    try { return validateJsonLd(JSON.parse(text)); } catch { return ["json"]; }
  }, [text]);
  return (
    <section className="card card-pad stack gap-s">
      <h2 className="fs-m">{t("title")}</h2>
      <p className="hint">{t("hint")}</p>
      <textarea className="input" rows={8} value={text} onChange={(e) => setText(e.target.value)} aria-label={t("title")} />
      <p className={errors.length ? "alert alert-warn" : "hint"}>{errors.length ? t("invalid") : t("valid")}</p>
      <button type="button" className="btn btn-ghost btn-sm self-start" onClick={() => setText(generated)}>{t("reset")}</button>
    </section>
  );
}
