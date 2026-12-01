import { getRequestConfig } from "next-intl/server";
import { cookies, headers } from "next/headers";
import { detectLocale } from "./locales";

export default getRequestConfig(async () => {
  const jar = await cookies();
  const accept = (await headers()).get("accept-language");
  const locale = detectLocale(jar.get("tournure-locale")?.value, accept);
  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
