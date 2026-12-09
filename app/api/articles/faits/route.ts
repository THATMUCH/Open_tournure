import { api, fail } from "@/lib/api";
import { contentLanguage } from "@/lib/content-language";
import { brandFacts, demoFacts, mergeFacts } from "@/lib/facts";
import { serpBody } from "@/lib/schemas";
import type { BrandProfile } from "@/lib/types";

export const POST = api({ body: serpBody, limit: ["facts", 30, 3600] }, async ({ supabase, body }) => {
  const { data: profile } = await supabase.from("brand_profiles").select("id, content_language, sources").eq("id", body.profile_id).maybeSingle<Pick<BrandProfile, "id" | "content_language" | "sources">>();
  if (!profile) return fail(404, "Site introuvable");
  const language = contentLanguage(body.language ?? profile.content_language);
  const brand = brandFacts(profile.sources ?? []);
  const web = process.env.AI_DEMO_MODE === "1" ? demoFacts(body.keyword, language) : [];
  return Response.json({ facts: mergeFacts(brand, web), demo: process.env.AI_DEMO_MODE === "1" });
});
