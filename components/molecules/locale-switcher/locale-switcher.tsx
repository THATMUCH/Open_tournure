"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { LOCALE_COOKIE, type Locale } from "@/i18n/locales";
import "./locale-switcher.css";

export function LocaleSwitcher() {
  const locale = useLocale() as Locale;
  const t = useTranslations("Locale");
  const router = useRouter();

  function choose(next: Locale) {
    if (next === locale) return;
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  return (
    <div className="seg locale-switcher" role="group" aria-label={t("label")}>
      <button type="button" aria-pressed={locale === "fr"} onClick={() => choose("fr")}>FR</button>
      <button type="button" aria-pressed={locale === "en"} onClick={() => choose("en")}>EN</button>
    </div>
  );
}
