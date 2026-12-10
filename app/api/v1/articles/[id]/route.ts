import { rpc, v1 } from "@/lib/v1";

export function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return v1(req, "v1-get", async (hash) => {
    const { id } = await ctx.params;
    return rpc("api_get_article", { p_hash: hash, p_id: id });
  });
}
