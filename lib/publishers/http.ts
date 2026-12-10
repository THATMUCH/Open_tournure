import { createHmac } from "node:crypto";
import type { Publisher, PublisherCredentials, PublisherKind, PublishInput, PublishResult } from "./types";

function b64url(value: string | Buffer) {
  return Buffer.from(value).toString("base64url");
}

/** Ghost Admin API key is `id:hexsecret`. The token is a short-lived HS256 JWT. */
export function ghostAdminToken(adminKey: string, now = Math.floor(Date.now() / 1000)) {
  const [id, secret] = adminKey.split(":");
  if (!id || !secret) throw new Error("Ghost admin key must look like id:secret");
  const header = b64url(JSON.stringify({ alg: "HS256", kid: id, typ: "JWT" }));
  const payload = b64url(JSON.stringify({ iat: now, exp: now + 300, aud: "/admin/" }));
  const sig = createHmac("sha256", Buffer.from(secret, "hex")).update(`${header}.${payload}`).digest("base64url");
  return `${header}.${payload}.${sig}`;
}

type Spec = {
  kind: PublisherKind;
  testPath: (creds: PublisherCredentials) => string;
  write: (creds: PublisherCredentials, post: PublishInput) => { url: string; body: unknown; headers: Record<string, string> };
};

const specs: Spec[] = [
  {
    kind: "ghost",
    testPath: (c) => `${c.siteUrl.replace(/\/$/, "")}/ghost/api/admin/site/`,
    write: (c, post) => ({
      url: `${c.siteUrl.replace(/\/$/, "")}/ghost/api/admin/posts/?source=html`,
      headers: { Authorization: `Ghost ${ghostAdminToken(c.secret)}`, "Content-Type": "application/json" },
      body: { posts: [{ title: post.title, html: post.html, status: post.status === "publish" ? "published" : "draft", custom_excerpt: post.excerpt }] },
    }),
  },
  {
    kind: "webflow",
    testPath: () => "https://api.webflow.com/v2/token/introspect",
    write: (c, post) => ({
      url: `https://api.webflow.com/v2/collections/${c.config?.collection_id ?? ""}/items`,
      headers: { Authorization: `Bearer ${c.secret}`, "Content-Type": "application/json" },
      body: { fieldData: { name: post.title, slug: post.slug, "post-body": post.html, "post-summary": post.excerpt }, isDraft: post.status !== "publish" },
    }),
  },
  {
    kind: "shopify",
    testPath: (c) => `${c.siteUrl.replace(/\/$/, "")}/admin/api/2024-10/shop.json`,
    write: (c, post) => ({
      url: `${c.siteUrl.replace(/\/$/, "")}/admin/api/2024-10/blogs/${c.config?.blog_id ?? "0"}/articles.json`,
      headers: { "X-Shopify-Access-Token": c.secret, "Content-Type": "application/json" },
      body: { article: { title: post.title, body_html: post.html, summary_html: post.excerpt, published: post.status === "publish" } },
    }),
  },
  {
    kind: "wix",
    testPath: () => "https://www.wixapis.com/blog/v3/posts?paging.limit=1",
    write: (_c, post) => ({
      url: "https://www.wixapis.com/blog/v3/draft-posts",
      headers: { Authorization: _c.secret, "wix-site-id": _c.config?.site_id ?? "", "Content-Type": "application/json" },
      body: { draftPost: { title: post.title, richContent: { nodes: [] }, excerpt: post.excerpt, status: post.status } },
    }),
  },
];

export function httpPublisher(kind: PublisherKind, fetchImpl: typeof fetch = fetch): Publisher {
  const spec = specs.find((item) => item.kind === kind);
  if (!spec) throw new Error(`No publisher for ${kind}`);
  return {
    kind,
    async test(creds) {
      if (process.env.AI_DEMO_MODE === "1") return { ok: true, message: `Demo ${kind} connection, no request sent.` };
      const headers: Record<string, string> = kind === "ghost"
        ? { Authorization: `Ghost ${ghostAdminToken(creds.secret)}` }
        : kind === "shopify"
          ? { "X-Shopify-Access-Token": creds.secret }
          : kind === "wix"
            ? { Authorization: creds.secret, "wix-site-id": creds.config?.site_id ?? "" }
            : { Authorization: `Bearer ${creds.secret}` };
      const res = await fetchImpl(spec.testPath(creds), { headers });
      if (!res.ok) throw new Error(`${kind} responded ${res.status}`);
      return { ok: true, message: `${kind} accepted the connection.` };
    },
    async upsert(creds, post): Promise<PublishResult> {
      if (process.env.AI_DEMO_MODE === "1") return { externalId: "demo", url: creds.siteUrl, status: post.status };
      const call = spec.write(creds, post);
      const res = await fetchImpl(call.url, { method: "POST", headers: call.headers, body: JSON.stringify(call.body) });
      if (!res.ok) throw new Error(`${kind} refused the article (${res.status})`);
      const data = await res.json().catch(() => ({})) as { posts?: { id?: string; url?: string }[]; article?: { id?: number; url?: string } };
      const id = String(data.posts?.[0]?.id ?? data.article?.id ?? "ok");
      return { externalId: id, url: data.posts?.[0]?.url ?? data.article?.url ?? creds.siteUrl, status: post.status };
    },
  };
}
