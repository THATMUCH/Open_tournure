import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { generateToken, hashToken, parseBearer, publicErrorStatus, tokenCanRead } from "../lib/api-tokens";
import { handleMcp } from "../lib/mcp";
import { openApiDocument } from "../lib/public-api";

describe("API tokens", () => {
  it("stores a hash, not the token, and refuses another workspace", () => {
    const created = generateToken();
    expect(created.token.startsWith("trn_")).toBe(true);
    expect(created.hash).toBe(hashToken(created.token));
    expect(created.hash).not.toBe(created.token);
    expect(tokenCanRead("owner-a", "owner-a")).toBe(true);
    expect(tokenCanRead("owner-a", "owner-b")).toBe(false);
    expect(parseBearer("Bearer " + created.token)).toBe(created.token);
    expect(parseBearer("Basic abc")).toBeNull();
    expect(publicErrorStatus("invalid_token")).toBe(401);
    expect(publicErrorStatus("not_found")).toBe(404);
  });

  it("keeps the service role out of the token migration and scopes every read to the token owner", () => {
    const sql = readFileSync("supabase/migrations/0031_api_tokens.sql", "utf8");
    expect(sql).toContain("security definer");
    expect(sql).toContain("revoked_at is null");
    expect(sql).toContain("user_id = owner");
    expect(sql).not.toContain("secret_encrypted");
    expect(sql).not.toContain("service_role");
    expect(sql).toContain("revoke all on function public.api_owner");
  });

  it("publishes OpenAPI for the four operations", () => {
    const doc = openApiDocument();
    expect(doc.paths["/api/v1/sites"].get.operationId).toBe("list_sites");
    expect(doc.paths["/api/v1/articles"].post.operationId).toBe("create_article");
    expect(doc.paths["/api/v1/articles/{id}"].get.operationId).toBe("get_article");
    expect(doc.paths["/api/v1/articles/{id}/publish"].post.operationId).toBe("publish_article");
  });

  it("lists MCP tools and calls only the requested one", async () => {
    const listed = await handleMcp({ method: "tools/list", id: 1 }, async () => ({}));
    const names = (listed as { result: { tools: { name: string }[] } }).result.tools.map((tool) => tool.name);
    expect(names).toEqual(["list_sites", "create_article", "get_article", "publish_article"]);
    const seen: string[] = [];
    const called = await handleMcp({ method: "tools/call", id: 2, params: { name: "list_sites", arguments: {} } }, async (name) => {
      seen.push(name);
      return [{ id: "site-1" }];
    });
    expect(seen).toEqual(["list_sites"]);
    expect(JSON.stringify(called)).toContain("site-1");
    const missing = await handleMcp({ method: "tools/call", id: 3, params: { name: "drop_database", arguments: {} } }, async () => ({}));
    expect(JSON.stringify(missing)).toContain("Unknown tool");
  });
});
