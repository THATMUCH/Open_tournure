export const publisherKinds = ["wordpress", "sanity", "ghost", "webhook", "webflow", "shopify", "wix"] as const;
export type PublisherKind = (typeof publisherKinds)[number];

export type PublishInput = {
  title: string;
  html: string;
  markdown: string;
  excerpt?: string;
  slug?: string;
  status: "draft" | "publish";
  date?: string;
  images?: { url: string; alt: string }[];
  meta?: { title?: string; description?: string; keyword?: string };
};

export type PublishResult = { externalId: string; url: string; status: string };

export type PublisherTest = { ok: boolean; message: string };

export type PublisherCredentials = {
  kind: PublisherKind;
  siteUrl: string;
  secret: string;
  username?: string;
  config?: Record<string, string>;
};

export interface Publisher {
  kind: PublisherKind;
  test(creds: PublisherCredentials): Promise<PublisherTest>;
  upsert(creds: PublisherCredentials, post: PublishInput): Promise<PublishResult>;
}
