import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import "@fontsource/syne/700.css";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/700.css";
import "@fontsource/space-mono/400.css";
import "@fontsource/newsreader/400.css";
import "@fontsource/newsreader/400-italic.css";
import "@fontsource/newsreader/500.css";
import "@fontsource/newsreader/600.css";
import "./styles/base/tokens.css";
import "./styles/base/reset.css";
import "./styles/base/typography.css";
import "./styles/base/layout.css";
import "./styles/base/motion.css";
import "@/components/atomic.css";
import "./styles/utilities.css";
import { LocaleSwitcher } from "@/components/molecules/locale-switcher";
import { ThemeToggle } from "@/components/molecules/theme-toggle";
import { Toaster } from "@/components/molecules/toast";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Meta");
  return {
    title: { default: t("title"), template: `%s · ${t("title")}` },
    description: t("description"),
  };
}

// Apply the saved theme before the first paint.
const THEME_SCRIPT = `try{var t=localStorage.getItem("tournure-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();
  return (
    <html lang={locale} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
      <body>
        <NextIntlClientProvider messages={messages}>
          <LocaleSwitcher />
          <ThemeToggle />
          {children}
          <Toaster />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
