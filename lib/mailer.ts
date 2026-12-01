import nodemailer from "nodemailer";

export type MailResult = { ok: true } | { ok: false; error: string };

/** Réglages SMTP lus dans l'environnement, ou null si l'envoi d'e-mails n'est pas configuré. */
export function smtpConfig(env: NodeJS.ProcessEnv = process.env) {
  const user = env.SMTP_USER?.trim();
  const pass = env.SMTP_PASSWORD?.replace(/\s+/g, "");
  if (!user || !pass) return null;
  const port = Number(env.SMTP_PORT) || 465;
  return { host: env.SMTP_HOST?.trim() || "smtp.gmail.com", port, secure: port === 465, auth: { user, pass }, from: env.SMTP_FROM?.trim() || `Tournure <${user}>` };
}

/** Envoie un e-mail par SMTP (Google Workspace par défaut). N'échoue jamais : le résultat dit pourquoi. */
export async function sendMail(message: { to: string; subject: string; text: string; html: string }): Promise<MailResult> {
  const cfg = smtpConfig();
  if (!cfg) return { ok: false, error: "L'envoi d'e-mails n'est pas configuré sur ce site." };
  try {
    const transport = nodemailer.createTransport({ host: cfg.host, port: cfg.port, secure: cfg.secure, auth: cfg.auth, connectionTimeout: 10000, socketTimeout: 15000 });
    await transport.sendMail({ from: cfg.from, ...message });
    return { ok: true };
  } catch (e) {
    console.error("[mailer]", e);
    return { ok: false, error: "Le serveur d'e-mails a refusé l'envoi." };
  }
}
