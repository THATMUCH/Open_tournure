import type { Publisher, PublisherKind } from "./types";
import { httpPublisher } from "./http";
import { webhookPublisher } from "./webhook";

export function publisherFor(kind: PublisherKind, fetchImpl?: typeof fetch): Publisher {
  if (kind === "webhook") return webhookPublisher(fetchImpl);
  if (kind === "wordpress" || kind === "sanity") {
    throw new Error(`${kind} stays on its existing connector`);
  }
  return httpPublisher(kind, fetchImpl);
}

export { webhookPayload, signWebhook, verifyWebhook } from "./webhook";
export { ghostAdminToken } from "./http";
export type { Publisher, PublisherCredentials, PublisherKind, PublishInput, PublishResult } from "./types";
