import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/syne/600.css";
import "@fontsource/syne/700.css";
import "@fontsource/space-mono/400.css";
import "@fontsource/space-mono/700.css";
import "@fontsource/newsreader/400.css";
import "@fontsource/newsreader/400-italic.css";
import "@fontsource/newsreader/500.css";
import "@fontsource/newsreader/600.css";
import "./styles/base/foundations.css";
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
import "./chrome.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Tournure", template: "%s · Tournure" },
  description: "SEO articles that sound like your brand.",
};

// Applies the saved theme before the first paint.
const THEME_SCRIPT = `try{var t=localStorage.getItem("tournure-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();
  return (
    <html lang={locale} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
      <body>
        <NextIntlClientProvider messages={messages}>
          <div className="chrome-tools">
            <LocaleSwitcher />
            <ThemeToggle />
          </div>
          {children}
          <Toaster />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
