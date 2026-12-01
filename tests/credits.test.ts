import { describe, expect, it, vi } from "vitest";
import { consumeQuota, quotaLeft, quotaMessage } from "../lib/credits";
import { inviteEmail } from "../lib/team-mail";
import { smtpConfig } from "../lib/mailer";

const fakeSupabase = (data: unknown, error: unknown = null) => ({ rpc: vi.fn(async () => ({ data, error })) }) as never;

describe("quotas", () => {
  it("lit le quota restant avec la bonne fonction", async () => {
    const sb = fakeSupabase({ left: 2, reason: null });
    const { state } = await quotaLeft(sb, "image");
    expect(state).toEqual({ left: 2, reason: null });
    expect((sb as unknown as { rpc: ReturnType<typeof vi.fn> }).rpc).toHaveBeenCalledWith("quota_left", { p_kind: "image" });
  });

  it("consomme une unité avec la bonne fonction", async () => {
    const sb = fakeSupabase({ left: 0, reason: null });
    await consumeQuota(sb, "analysis");
    expect((sb as unknown as { rpc: ReturnType<typeof vi.fn> }).rpc).toHaveBeenCalledWith("consume_quota", { p_kind: "analysis" });
  });

  it("n'expose plus aucune fonction de remboursement", async () => {
    const mod = await import("../lib/credits");
    expect(Object.keys(mod).filter((k) => /refund/i.test(k))).toEqual([]);
  });

  it("explique la fin de l'essai, l'absence d'abonnement et l'épuisement du quota", () => {
    expect(quotaMessage("credit", "trial_over")).toMatch(/essai gratuit est terminé/);
    expect(quotaMessage("image", "no_subscription")).toMatch(/Aucun abonnement actif/);
    expect(quotaMessage("analysis", "quota")).toMatch(/quota d'analyses/);
    expect(quotaMessage("credit", null)).toMatch(/quota d'articles/);
  });
});

describe("e-mail d'invitation", () => {
  it("nomme l'invitant, donne le lien et la date limite", () => {
    const m = inviteEmail({ inviter: "Thomas", link: "https://site.fr/equipe/rejoindre?token=abc", expiresOn: "25 octobre" });
    expect(m.subject).toBe("Thomas vous invite à rejoindre son équipe sur Tournure");
    expect(m.text).toContain("https://site.fr/equipe/rejoindre?token=abc");
    expect(m.text).toContain("25 octobre");
  });

  it("neutralise le HTML dans le nom de l'invitant", () => {
    const m = inviteEmail({ inviter: "<script>x</script>", link: "https://s.fr/?a=1&b=2", expiresOn: "1er novembre" });
    expect(m.html).not.toContain("<script>");
    expect(m.html).toContain("&lt;script&gt;");
    expect(m.html).toContain("a=1&amp;b=2");
  });
});

describe("smtpConfig", () => {
  it("renvoie null tant que l'identifiant ou le mot de passe manque", () => {
    expect(smtpConfig({} as unknown as NodeJS.ProcessEnv)).toBeNull();
    expect(smtpConfig({ SMTP_USER: "a@b.fr" } as unknown as NodeJS.ProcessEnv)).toBeNull();
  });

  it("utilise Google par défaut et retire les espaces du mot de passe d'application", () => {
    const c = smtpConfig({ SMTP_USER: "editor@example.com", SMTP_PASSWORD: "abcd efgh ijkl mnop" } as unknown as NodeJS.ProcessEnv)!;
    expect(c).toMatchObject({ host: "smtp.gmail.com", port: 465, secure: true, from: "Tournure <editor@example.com>" });
    expect(c.auth.pass).toBe("abcdefghijklmnop");
  });
});
