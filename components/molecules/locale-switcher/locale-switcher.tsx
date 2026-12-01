"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { localeCookie, locales, type Locale } from "@/i18n/config";

export function LocaleSwitcher() {
  const locale = useLocale();
  const t = useTranslations("locale");
  const router = useRouter();

  function choose(next: Locale) {
    document.cookie = `${localeCookie}=${next}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  return (
    <div className="seg locale-switcher" role="group" aria-label={t("group")}>
      {locales.map((code) => (
        <button key={code} type="button" aria-pressed={locale === code} onClick={() => choose(code)}>
          {t(code)}
        </button>
      ))}
    </div>
  );
}
