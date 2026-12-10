import { handleMcp, type McpToolName } from "@/lib/mcp";
import { PublicApiError, demoArticleBody, rpc, v1 } from "@/lib/v1";

async function dispatch(hash: string, name: McpToolName, args: Record<string, unknown>) {
  try {
    if (name === "list_sites") return await rpc("api_list_sites", { p_hash: hash });
    if (name === "get_article") return await rpc("api_get_article", { p_hash: hash, p_id: args.id });
    if (name === "publish_article") return await rpc("api_publish_article", { p_hash: hash, p_id: args.id });
    return await rpc("api_create_article", {
      p_hash: hash,
      p_profile: args.profile_id,
      p_keyword: args.keyword,
      p_title: args.title ?? "",
      p_content: demoArticleBody(),
    });
  } catch (error) {
    if (error instanceof PublicApiError) return { error: error.message };
    throw error;
  }
}

export function POST(req: Request) {
  return v1(req, "v1-mcp", async (hash) => {
    const message = await req.json().catch(() => ({}));
    const result = await handleMcp(message, (name, args) => dispatch(hash, name, args));
    return result ?? { ok: true };
  });
}
