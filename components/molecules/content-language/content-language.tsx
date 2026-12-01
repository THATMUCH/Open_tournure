"use client";

import { useTranslations } from "next-intl";
import { contentLanguages, type ContentLanguage } from "@/lib/content-language";

export function ContentLanguageField({ value, onChange }: { value: ContentLanguage; onChange: (value: ContentLanguage) => void }) {
  const t = useTranslations("contentLanguage");
  return (
    <div className="row wrap justify-between gap-sm profile-editor-callout">
      <span className="stack">
        <span className="label" id="content-language">{t("label")}</span>
        <span className="hint">{t("hint")}</span>
      </span>
      <div className="seg" role="group" aria-labelledby="content-language">
        {contentLanguages.map((code) => (
          <button key={code} type="button" aria-pressed={value === code} onClick={() => onChange(code)}>{t(code)}</button>
        ))}
      </div>
    </div>
  );
}
