import { afterEach, describe, expect, it } from "vitest";
import { siteOrigin } from "../lib/site-origin";

const req = (url: string, headers: Record<string, string> = {}) => new Request(url, { headers });
const saved = process.env.NEXT_PUBLIC_SITE_URL;
afterEach(() => { if (saved === undefined) delete process.env.NEXT_PUBLIC_SITE_URL; else process.env.NEXT_PUBLIC_SITE_URL = saved; });

describe("siteOrigin", () => {
  it("préfère NEXT_PUBLIC_SITE_URL, sans slash final", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://mon-site.fr/";
    expect(siteOrigin(req("https://0.0.0.0:3000/auth/callback"))).toBe("https://mon-site.fr");
  });

  it("ignore une adresse locale et lit les en-têtes du proxy", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
    const r = req("https://0.0.0.0:3000/x", { "x-forwarded-host": "mon-site.fr", "x-forwarded-proto": "https" });
    expect(siteOrigin(r)).toBe("https://mon-site.fr");
  });

  it("garde le premier hôte d'une liste d'en-têtes", () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    expect(siteOrigin(req("http://0.0.0.0:3000/x", { "x-forwarded-host": "a.fr, b.fr", "x-forwarded-proto": "https, http" }))).toBe("https://a.fr");
  });

  it("retombe sur l'adresse de la requête en local", () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    expect(siteOrigin(req("http://localhost:3000/x"))).toBe("http://localhost:3000");
  });
});
