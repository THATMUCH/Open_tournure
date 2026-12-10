import { z } from "zod";

export const createArticleBody = z.object({
  profile_id: z.string().uuid(),
  keyword: z.string().trim().min(1).max(180),
  title: z.string().trim().max(200).optional(),
});

export const articleIdBody = z.object({
  id: z.string().uuid(),
});

export type CreateArticleInput = z.infer<typeof createArticleBody>;

/** OpenAPI 3.1 document. Request bodies come from the Zod schemas above. */
export function openApiDocument() {
  const articleSchema = {
    type: "object",
    properties: {
      id: { type: "string", format: "uuid" },
      profile_id: { type: "string", format: "uuid" },
      keyword: { type: "string" },
      title: { type: "string" },
      content_md: { type: "string" },
      status: { type: "string" },
      published_url: { type: "string", nullable: true },
      word_count: { type: "integer" },
    },
    required: ["id", "keyword", "title", "status"],
  };
  return {
    openapi: "3.1.0",
    info: {
      title: "Tournure API",
      version: "1.0.0",
      description: "Personal tokens are hashed. The service role key is not required. publish_article queues a job and does not return CMS secrets.",
    },
    components: {
      securitySchemes: { bearer: { type: "http", scheme: "bearer" } },
    },
    security: [{ bearer: [] }],
    paths: {
      "/api/v1/sites": {
        get: { operationId: "list_sites", summary: "List sites in the token workspace", responses: { "200": { description: "Sites" } } },
      },
      "/api/v1/articles": {
        post: {
          operationId: "create_article",
          summary: "Create a draft from a keyword",
          requestBody: { required: true, content: { "application/json": { schema: z.toJSONSchema(createArticleBody) } } },
          responses: { "201": { description: "Draft", content: { "application/json": { schema: articleSchema } } } },
        },
      },
      "/api/v1/articles/{id}": {
        get: {
          operationId: "get_article",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          responses: { "200": { description: "Article", content: { "application/json": { schema: articleSchema } } } },
        },
      },
      "/api/v1/articles/{id}/publish": {
        post: {
          operationId: "publish_article",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          responses: { "202": { description: "Queued" } },
        },
      },
    },
  };
}
