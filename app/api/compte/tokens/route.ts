import { z } from "zod";
import { api, fail, uuid } from "@/lib/api";
import { generateToken } from "@/lib/api-tokens";

const createSchema = z.object({ name: z.string().trim().min(1).max(80) });
const revokeSchema = z.object({ id: uuid });

export const GET = api({ limit: ["tokens-read", 60, 3600] }, async ({ supabase }) => {
  const { data, error } = await supabase.from("api_tokens").select("id, name, prefix, created_at, revoked_at, last_used_at").order("created_at", { ascending: false });
  if (error) return fail(500, error.message);
  return Response.json({ tokens: data ?? [] });
});

export const POST = api({ body: createSchema, limit: ["tokens-create", 20, 3600] }, async ({ supabase, body }) => {
  const created = generateToken();
  const { error } = await supabase.from("api_tokens").insert({ name: body.name, token_hash: created.hash, prefix: created.prefix });
  if (error) return fail(500, error.message);
  return Response.json({ token: created.token, prefix: created.prefix, name: body.name });
});

export const DELETE = api({ body: revokeSchema, limit: ["tokens-revoke", 20, 3600] }, async ({ supabase, body }) => {
  const { error } = await supabase.from("api_tokens").update({ revoked_at: new Date().toISOString() }).eq("id", body.id).is("revoked_at", null);
  if (error) return fail(500, error.message);
  return Response.json({ ok: true });
});
