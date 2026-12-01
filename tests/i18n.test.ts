import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const ALLOW_SAME = new Set([
  "Tournure",
  "WordPress",
  "Stripe",
  "Sanity",
  "Gemini",
  "Supabase",
  "Markdown",
  "HTML",
  "PDF",
  "LinkedIn",
  "Instagram",
  "Facebook",
  "Claude",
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

describe("messages", () => {
  const french = flatten(fr);
  const english = flatten(en);

  it("uses the same keys in French and English", () => {
    expect(Object.keys(english).sort()).toEqual(Object.keys(french).sort());
  });

  it("translates every English value, except product names", () => {
    const same = Object.keys(french).filter((key) => french[key] === english[key] && !ALLOW_SAME.has(french[key]));
    expect(same).toEqual([]);
  });

  it("does not put a space or nbsp before : ; ? ! in English", () => {
    const bad = Object.entries(english).filter(([, value]) => /[ \u00A0\u202F][:;?!]/.test(value));
    expect(bad.map(([key]) => key)).toEqual([]);
  });
});
