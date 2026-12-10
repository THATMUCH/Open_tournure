import { z } from "zod";
import { api } from "@/lib/api";
import { serpBody } from "@/lib/schemas";
import { closeTopics, originality, sharedQueries } from "@/lib/similarity";

const bodySchema = serpBody.extend({
  markdown: z.string().max(300_000).optional(),
  queries: z.array(z.object({ query: z.string().max(200), url: z.string().max(500) })).max(50).optional(),
});

export const POST = api({ body: bodySchema, limit: ["cannibal", 40, 3600] }, async ({ supabase, body }) => {
  const { data: articles } = await supabase.from("articles").select("id, title, keyword").eq("profile_id", body.profile_id).limit(200);
  const pages = (articles ?? []).map((article) => ({ title: article.title as string, keyword: article.keyword as string, href: `/articles/${article.id as string}` }));
  if (process.env.AI_DEMO_MODE === "1") pages.push({ title: "Bienfaits du thé matcha", keyword: "thé matcha bienfaits", href: "/contenu" });
  return Response.json({
    close: closeTopics(body.keyword, pages),
    copied: body.markdown
      ? originality(body.markdown, process.env.AI_DEMO_MODE === "1"
        ? [{ url: "https://example.com/competitor", text: "whisk the matcha with hot water until the surface is smooth and even" }]
        : [])
      : [],
    queries: sharedQueries(body.queries ?? []),
  });
});
