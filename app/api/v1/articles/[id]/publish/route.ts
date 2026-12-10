import { rpc, v1 } from "@/lib/v1";

export function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return v1(req, "v1-publish", async (hash) => {
    const { id } = await ctx.params;
    return rpc("api_publish_article", { p_hash: hash, p_id: id });
  }, 202);
}
