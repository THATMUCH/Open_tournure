import { describe, expect, it } from "vitest";
import { ghostAdminToken, publisherFor, signWebhook, verifyWebhook, webhookPayload } from "../lib/publishers";

describe("publishers", () => {
  it("signs a webhook and retries until the endpoint accepts", async () => {
    const body = JSON.stringify(webhookPayload({ title: "T", html: "<p>x</p>", markdown: "x", status: "draft" }));
    const secret = "test-secret";
    const signature = signWebhook(secret, body);
    expect(verifyWebhook(secret, body, signature)).toBe(true);
    expect(verifyWebhook(secret, body, "sha256=nope")).toBe(false);
    let calls = 0;
    const publisher = publisherFor("webhook", (async () => {
      calls += 1;
      if (calls < 2) return { ok: false, status: 500, json: async () => ({}) } as Response;
      return { ok: true, status: 200, json: async () => ({}) } as Response;
    }) as typeof fetch);
    const previous = process.env.AI_DEMO_MODE;
    delete process.env.AI_DEMO_MODE;
    const result = await publisher.upsert({ kind: "webhook", siteUrl: "https://hooks.example/tournure", secret }, { title: "T", html: "<p>x</p>", markdown: "x", status: "draft" });
    if (previous === undefined) delete process.env.AI_DEMO_MODE;
    else process.env.AI_DEMO_MODE = previous;
    expect(result.status).toBe("draft");
    expect(calls).toBe(2);
  });

  it("builds a Ghost admin token and skips the network in demo mode", async () => {
    const token = ghostAdminToken(`${"a".repeat(8)}:${"ab".repeat(32)}`, 1_700_000_000);
    expect(token.split(".")).toHaveLength(3);
    process.env.AI_DEMO_MODE = "1";
    for (const kind of ["ghost", "webflow", "shopify", "wix", "webhook"] as const) {
      const test = await publisherFor(kind, (async () => { throw new Error("network"); }) as typeof fetch).test({
        kind, siteUrl: "https://example.com", secret: "id:secret", config: { collection_id: "c", blog_id: "1", site_id: "s" },
      });
      expect(test.ok).toBe(true);
    }
  });
});
