import { z } from "zod";
import { articleIdBody, createArticleBody } from "./public-api";

export const mcpTools = [
  { name: "list_sites", description: "List the sites this API token can see.", input: z.object({}) },
  { name: "create_article", description: "Create a draft article from a keyword. Demo mode stores a sample paragraph and does not call a model.", input: createArticleBody },
  { name: "get_article", description: "Read one article in this token's workspace.", input: articleIdBody },
  { name: "publish_article", description: "Queue the article for the existing publisher. Does not return CMS secrets.", input: articleIdBody },
] as const;

export type McpToolName = (typeof mcpTools)[number]["name"];

type RpcId = string | number | null;

export type McpMessage = {
  jsonrpc?: string;
  id?: RpcId;
  method?: string;
  params?: { name?: string; arguments?: unknown };
};

export async function handleMcp(message: McpMessage, call: (name: McpToolName, args: Record<string, unknown>) => Promise<unknown>) {
  const id = message.id ?? null;
  if (message.method === "initialize") {
    return { jsonrpc: "2.0", id, result: { protocolVersion: "2024-11-05", capabilities: { tools: {} }, serverInfo: { name: "tournure", version: "0.1.0" } } };
  }
  if (message.method === "notifications/initialized") return null;
  if (message.method === "tools/list") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        tools: mcpTools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: z.toJSONSchema(tool.input) })),
      },
    };
  }
  if (message.method === "tools/call") {
    const name = message.params?.name;
    const tool = mcpTools.find((item) => item.name === name);
    if (!tool) return { jsonrpc: "2.0", id, error: { code: -32602, message: "Unknown tool" } };
    const parsed = tool.input.safeParse(message.params?.arguments ?? {});
    if (!parsed.success) return { jsonrpc: "2.0", id, error: { code: -32602, message: parsed.error.issues[0]?.message ?? "Invalid arguments" } };
    const data = await call(tool.name, parsed.data as Record<string, unknown>);
    return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify(data) }] } };
  }
  return { jsonrpc: "2.0", id, error: { code: -32601, message: "Method not found" } };
}
