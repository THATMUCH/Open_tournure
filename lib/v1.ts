import { createAnonClient } from "./supabase/anon";
import { hashToken, parseBearer, publicErrorMessage, publicErrorStatus } from "./api-tokens";

export class PublicApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  let supabase;
  try {
    supabase = createAnonClient();
  } catch (error) {
    const message = error instanceof Error ? error.message : "schema cache";
    throw new PublicApiError(publicErrorStatus(message), publicErrorMessage(message));
  }
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new PublicApiError(publicErrorStatus(error.message), publicErrorMessage(error.message));
  return data as T;
}

export async function v1(req: Request, key: string, run: (hash: string) => Promise<unknown>, status = 200) {
  const token = parseBearer(req.headers.get("authorization"));
  if (!token) return Response.json({ error: "Send Authorization: Bearer trn_…" }, { status: 401 });
  const hash = hashToken(token);
  try {
    const allowed = await rpc<boolean>("api_rate_ok", { p_hash: hash, p_key: key, p_max: 60, p_window_seconds: 3600 });
    if (!allowed) return Response.json({ error: "Too many requests." }, { status: 429 });
    return Response.json(await run(hash), { status });
  } catch (error) {
    if (error instanceof PublicApiError) return Response.json({ error: error.message }, { status: error.status });
    console.error("[v1]", error);
    return Response.json({ error: "The request failed." }, { status: 500 });
  }
}

export function demoArticleBody(): string {
  return process.env.AI_DEMO_MODE === "1" ? "Demo draft. No model was called and no API key was used." : "";
}
