import { createHmac, timingSafeEqual } from "node:crypto";
import type { Publisher, PublisherCredentials, PublishInput, PublishResult } from "./types";

export type WebhookPayload = {
  event: "article.upsert";
  title: string;
  html: string;
  markdown: string;
  excerpt: string;
  slug: string;
  status: "draft" | "publish";
  date?: string;
  meta: { title?: string; description?: string; keyword?: string };
  images: { url: string; alt: string }[];
};

export function webhookPayload(post: PublishInput): WebhookPayload {
  return {
    event: "article.upsert",
    title: post.title,
    html: post.html,
    markdown: post.markdown,
    excerpt: post.excerpt ?? "",
    slug: post.slug ?? "",
    status: post.status,
    date: post.date,
    meta: post.meta ?? {},
    images: post.images ?? [],
  };
}

export function signWebhook(secret: string, body: string) {
  return `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
}

export function verifyWebhook(secret: string, body: string, header: string) {
  const expected = signWebhook(secret, body);
  const a = Buffer.from(expected);
  const b = Buffer.from(header);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function retryDelays(attempts = 3) {
  return Array.from({ length: attempts }, (_, i) => 500 * 2 ** i);
}

async function postOnce(url: string, body: string, signature: string, fetchImpl: typeof fetch) {
  const res = await fetchImpl(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Tournure-Signature": signature },
    body,
  });
  if (!res.ok) throw new Error(`Webhook responded ${res.status}`);
  return res;
}

export function webhookPublisher(fetchImpl: typeof fetch = fetch): Publisher {
  return {
    kind: "webhook",
    async test(creds) {
      if (process.env.AI_DEMO_MODE === "1") return { ok: true, message: "Demo webhook, no request sent." };
      const body = JSON.stringify({ event: "connection.test" });
      await postOnce(creds.siteUrl, body, signWebhook(creds.secret, body), fetchImpl);
      return { ok: true, message: "Webhook accepted the test." };
    },
    async upsert(creds, post): Promise<PublishResult> {
      if (process.env.AI_DEMO_MODE === "1") return { externalId: "demo", url: creds.siteUrl, status: post.status };
      const body = JSON.stringify(webhookPayload(post));
      const signature = signWebhook(creds.secret, body);
      let last: unknown;
      for (const delay of retryDelays()) {
        try {
          await postOnce(creds.siteUrl, body, signature, fetchImpl);
          return { externalId: signature.slice(0, 16), url: creds.siteUrl, status: post.status };
        } catch (error) {
          last = error;
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
      throw last instanceof Error ? last : new Error("Webhook failed");
    },
  };
}
