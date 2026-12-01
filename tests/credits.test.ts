import { afterEach, describe, expect, it, vi } from "vitest";
import { consumeQuota, hasQuota, parseOptionalLimit, quotaLeft, quotaLimits, quotaMessage } from "../lib/credits";
import { maxProfiles, profileLimitMessage } from "../lib/limits";
import { inviteEmail } from "../lib/team-mail";
import { smtpConfig } from "../lib/mailer";

const fakeSupabase = (data: unknown, error: unknown = null) => ({ rpc: vi.fn(async () => ({ data, error })) }) as never;

describe("quotas", () => {
  afterEach(() => {
    delete process.env.MONTHLY_ARTICLES_LIMIT;
    delete process.env.MONTHLY_IMAGES_LIMIT;
    delete process.env.MONTHLY_ANALYSES_LIMIT;
    delete process.env.MAX_SITES;
  });

  it("is unlimited by default when no env limit is set", async () => {
    const sb = fakeSupabase({ left: null, used: 3, limit: null, unlimited: true, reason: null });
    const { state } = await quotaLeft(sb, "image");
    expect(state).toEqual({ left: null, used: 3, limit: null, unlimited: true, reason: null });
    expect((sb as unknown as { rpc: ReturnType<typeof vi.fn> }).rpc).toHaveBeenCalledWith("quota_left", { p_kind: "image", p_limit: null });
    expect(hasQuota(state)).toBe(true);
    expect(quotaLimits()).toEqual({ articles: null, images: null, analyses: null, sites: null });
  });

  it("passes configured env limits to the RPC and checks remaining units", async () => {
    process.env.MONTHLY_ANALYSES_LIMIT = "12";
    const sb = fakeSupabase({ left: 11, used: 1, limit: 12, unlimited: false, reason: null });
    const { state } = await consumeQuota(sb, "analysis");
    expect((sb as unknown as { rpc: ReturnType<typeof vi.fn> }).rpc).toHaveBeenCalledWith("consume_quota", { p_kind: "analysis", p_limit: 12 });
    expect(hasQuota(state)).toBe(true);
    expect(hasQuota({ left: 0, used: 12, limit: 12, unlimited: false, reason: "quota" })).toBe(false);
  });

  it("ignores invalid, blank, or non-positive env limits", () => {
    expect(parseOptionalLimit(undefined)).toBeNull();
    expect(parseOptionalLimit("")).toBeNull();
    expect(parseOptionalLimit("0")).toBeNull();
    expect(parseOptionalLimit("-5")).toBeNull();
    expect(parseOptionalLimit("abc")).toBeNull();
    expect(parseOptionalLimit("1.5")).toBeNull();
    expect(parseOptionalLimit("25")).toBe(25);
  });

  it("reads optional MAX_SITES cap cleanly", () => {
    expect(maxProfiles()).toBeNull();
    process.env.MAX_SITES = "4";
    expect(maxProfiles()).toBe(4);
    expect(profileLimitMessage("en")).toContain("4 sites");
  });

  it("exposes no refund function", async () => {
    const mod = await import("../lib/credits");
    expect(Object.keys(mod).filter((k) => /refund/i.test(k))).toEqual([]);
  });

  it("explains quota exhaustion or unavailable account cleanly", () => {
    expect(quotaMessage("credit", "quota")).toMatch(/quota d'articles/);
    expect(quotaMessage("image", "no_account")).toMatch(/Quota indisponible/);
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
    const c = smtpConfig({ SMTP_USER: "user@example.com", SMTP_PASSWORD: "abcd efgh ijkl mnop" } as unknown as NodeJS.ProcessEnv)!;
    expect(c).toMatchObject({ host: "smtp.gmail.com", port: 465, secure: true, from: "Tournure <user@example.com>" });
    expect(c.auth.pass).toBe("abcdefghijklmnop");
  });
});
