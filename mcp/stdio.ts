import { handleMcp, type McpMessage, type McpToolName } from "../lib/mcp";

const url = process.env.TOURNURE_API_URL?.replace(/\/$/, "");
const token = process.env.TOURNURE_API_TOKEN?.trim();

async function callApi(name: McpToolName, args: Record<string, unknown>) {
  if (!url || !token) throw new Error("Set TOURNURE_API_URL and TOURNURE_API_TOKEN.");
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  if (name === "list_sites") return read(await fetch(`${url}/api/v1/sites`, { headers }));
  if (name === "get_article") return read(await fetch(`${url}/api/v1/articles/${args.id}`, { headers }));
  if (name === "publish_article") return read(await fetch(`${url}/api/v1/articles/${args.id}/publish`, { method: "POST", headers }));
  return read(await fetch(`${url}/api/v1/articles`, { method: "POST", headers, body: JSON.stringify(args) }));
}

async function read(res: Response) {
  const body = await res.json().catch(() => ({ error: res.statusText }));
  if (!res.ok) throw new Error(typeof body.error === "string" ? body.error : `HTTP ${res.status}`);
  return body;
}

function write(payload: unknown) {
  if (payload == null) return;
  const json = JSON.stringify(payload);
  process.stdout.write(`Content-Length: ${Buffer.byteLength(json)}\r\n\r\n${json}`);
}

let buffer = Buffer.alloc(0);
process.stdin.on("data", (chunk: Buffer) => {
  buffer = Buffer.concat([buffer, chunk]);
  for (;;) {
    const headerEnd = buffer.indexOf("\r\n\r\n");
    if (headerEnd < 0) return;
    const header = buffer.subarray(0, headerEnd).toString("utf8");
    const match = /Content-Length:\s*(\d+)/i.exec(header);
    if (!match) { buffer = buffer.subarray(headerEnd + 4); continue; }
    const length = Number(match[1]);
    const start = headerEnd + 4;
    if (buffer.length < start + length) return;
    const raw = buffer.subarray(start, start + length).toString("utf8");
    buffer = buffer.subarray(start + length);
    void handleMcp(JSON.parse(raw) as McpMessage, callApi).then(write).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : "MCP call failed";
      write({ jsonrpc: "2.0", id: null, error: { code: -32000, message } });
    });
  }
});
