import { translate } from "./i18n/catalog";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Invitation email. `locale` is the interface language of the person who sent it. */
export function inviteEmail({ inviter, link, expiresOn, locale }: { inviter: string; link: string; expiresOn: string; locale?: string | null }) {
  const t = (path: string, vars?: Record<string, string | number>) => translate(locale, path, vars);
  const subject = t("email.inviteSubject", { inviter });
  const lead = t("email.inviteLead", { inviter });
  const expiry = t("email.inviteExpiry", { date: expiresOn });
  const ignore = t("email.inviteIgnore", { inviter });
  const text = `${t("email.inviteTitle")}

${lead}

${t("email.inviteAction")}
${link}

${expiry}

${ignore}`;
  const html = `<div style="font-family:system-ui,sans-serif;max-width:520px;color:#1c1530;line-height:1.55">
<h2 style="margin:0 0 12px">${esc(t("email.inviteTitle"))}</h2>
<p>${esc(lead)}</p>
<p>${esc(t("email.inviteHtmlAction"))}</p>
<p><a href="${esc(link)}" style="display:inline-block;padding:12px 22px;background:#3b2086;color:#ffffff;border-radius:999px;text-decoration:none;font-weight:600">${esc(t("email.inviteButton"))}</a></p>
<p style="color:#6b6480;font-size:13px">${esc(expiry)} ${esc(ignore)}</p>
</div>`;
  return { subject, text, html };
}
