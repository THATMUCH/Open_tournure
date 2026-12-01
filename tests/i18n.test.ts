import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { inviteEmail } from "../lib/team-mail";
import { readability } from "../lib/seo";
import { writePrompt } from "../lib/prompts";
import type { BrandProfile } from "../lib/types";

const ALLOW_SAME = new Set([
  "Tournure",
  "WordPress",
  "Stripe",
  "Sanity",
  "HubSpot",
  "Gemini",
  "Claude",
  "Supabase",
  "Google",
  "LinkedIn",
  "Instagram",
  "Facebook",
  "SEO",
  "FAQ",
  "PDF",
  "CMS",
  "API",
  "URL",
  "HTML",
  "Markdown",
  "OAuth",
  "SMTP",
  "H1",
  "H2",
  "H3",
  "Français",
  "English",
  "X",
]);

function flatten(value: unknown, prefix = ""): Record<string, string> {
  const out: Record<string, string> = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return out;
  for (const [key, child] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof child === "string") out[path] = child;
    else Object.assign(out, flatten(child, path));
  }
  return out;
}

describe("message catalogs", () => {
  const french = flatten(fr);
  const english = flatten(en);

  it("has the same keys in French and English", () => {
    expect(Object.keys(english).sort()).toEqual(Object.keys(french).sort());
  });

  it("translates every English value, except product and language names", () => {
    for (const [key, value] of Object.entries(english)) {
      if (ALLOW_SAME.has(value)) continue;
      expect(value, key).not.toBe(french[key]);
    }
  });

  it("does not put a space before : ; ? ! in English", () => {
    for (const [key, value] of Object.entries(english)) {
      expect(value, key).not.toMatch(/[\s\u00a0\u202f][:;?!]/);
    }
  });
});

describe("content language", () => {
  it("scores English with Flesch reading ease", () => {
    const easy = "Cats sit on mats. Dogs run in parks. Birds fly over trees.";
    expect(readability(easy, "en")).toBeGreaterThan(readability("The epistemological ramifications of quaternary methodological frameworks remain fundamentally opaque.", "en"));
  });

  it("asks the model to write English when the site language is English", () => {
    const profile = {
      name: "Example",
      site_url: "https://example.com",
      tones: [],
      address: "vous",
      content_language: "en",
      words_preferred: [],
      words_avoided: [],
      instructions: null,
      sector: null,
      audience: null,
      offers: [],
      usp: null,
      competitors: [],
      keywords: [],
      default_length: 800,
      seo_rules: { single_h1: true, h2_every_300: false, faq: false, toc: false },
      priority_pages: [],
      sources: [],
      examples: [],
      author: {},
      image_style: {},
      publish_per_week: 1,
      publish_weeks: 4,
      auto_publish: false,
    } as unknown as BrandProfile;
    const prompt = writePrompt(profile, { keyword: "green tea", intent: "informer", length: 800, title: "Green tea", outline: [{ level: 2, text: "Brewing" }] });
    expect(prompt.system).toContain("natural English");
    expect(prompt.user).toContain("Write the full article in English");
    expect(prompt.system).not.toContain("Écris en français");
  });
});

describe("invitation email language", () => {
  it("writes the English invitation when asked", () => {
    const mail = inviteEmail({ inviter: "Ada", link: "https://example.com/join", expiresOn: "1 May", locale: "en" });
    expect(mail.subject).toBe("Ada invites you to join their team on Tournure");
    expect(mail.text).toContain("https://example.com/join");
    expect(mail.html).toContain("Join the team");
  });
});
