import type { Locale } from "@/i18n/locales";
import { t } from "./i18n/translate";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Invitation email. `locale` is the interface language of the person who sends the invite. */
export function inviteEmail({ inviter, link, expiresOn, locale = "fr" }: { inviter: string; link: string; expiresOn: string; locale?: Locale }) {
  const subject = t(locale, "Email.inviteSubject", { inviter });
  const text = t(locale, "Email.inviteText", { inviter, link, expiresOn });
  const html = `<div style="font-family:system-ui,sans-serif;max-width:520px;color:#1c1530;line-height:1.55">
<h2 style="margin:0 0 12px">${esc(t(locale, "Email.inviteHeading"))}</h2>
<p>${t(locale, "Email.inviteHtml", { inviter: esc(inviter) })}</p>
<p>${esc(t(locale, "Email.inviteCtaHint"))}</p>
<p><a href="${esc(link)}" style="display:inline-block;padding:12px 22px;background:#3b2086;color:#ffffff;border-radius:999px;text-decoration:none;font-weight:600">${esc(t(locale, "Email.inviteButton"))}</a></p>
<p style="color:#6b6480;font-size:13px">${esc(t(locale, "Email.inviteFooter", { expiresOn, inviter }))}</p>
</div>`;
  return { subject, text, html };
}
