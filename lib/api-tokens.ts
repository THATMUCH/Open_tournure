import { createHash, randomBytes } from "node:crypto";

/** A token can read a row only when that row belongs to the token's workspace. */
export function tokenCanRead(tokenOwner: string, rowOwner: string): boolean {
  return tokenOwner.length > 0 && tokenOwner === rowOwner;
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Plaintext is shown once. The database stores hashToken(token). */
export function generateToken(): { token: string; prefix: string; hash: string } {
  const token = `trn_${randomBytes(24).toString("base64url")}`;
  return { token, prefix: token.slice(0, 12), hash: hashToken(token) };
}

export function parseBearer(header: string | null): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(trn_[A-Za-z0-9_-]+)$/i.exec(header.trim());
  return match ? match[1] : null;
}

function missingApi(message: string) {
  return /schema cache|does not exist|could not find the function/i.test(message);
}

export function publicErrorStatus(message: string): number {
  if (message.includes("invalid_token")) return 401;
  if (message.includes("not_found")) return 404;
  if (message.includes("invalid_request")) return 400;
  if (missingApi(message)) return 503;
  return 500;
}

export function publicErrorMessage(message: string): string {
  if (message.includes("invalid_token")) return "API token was refused.";
  if (message.includes("not_found")) return "That record is not in this workspace.";
  if (message.includes("invalid_request")) return "The request is incomplete.";
  if (missingApi(message)) return "Apply migration 0031_api_tokens.sql before using the public API.";
  return "The request failed.";
}
