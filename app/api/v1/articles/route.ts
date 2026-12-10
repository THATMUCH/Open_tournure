import { createArticleBody } from "@/lib/public-api";
import { PublicApiError, demoArticleBody, rpc, v1 } from "@/lib/v1";

export const POST = (req: Request) => v1(req, "v1-create", async (hash) => {
  const parsed = createArticleBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new PublicApiError(400, "The request is incomplete.");
  return rpc("api_create_article", {
    p_hash: hash,
    p_profile: parsed.data.profile_id,
    p_keyword: parsed.data.keyword,
    p_title: parsed.data.title ?? "",
    p_content: demoArticleBody(),
  });
}, 201);
