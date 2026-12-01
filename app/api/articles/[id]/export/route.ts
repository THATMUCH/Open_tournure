import { api, fail } from "@/lib/api";
import { contentLanguage } from "@/lib/content-language";
import { slugify, toDocx, toHtmlFile, toMarkdownFile } from "@/lib/export";
import { toPdf } from "@/lib/pdf";
import type { Article } from "@/lib/types";

export const GET = api({ limit: ["export", 120, 3600] }, async ({ supabase, req, params }) => {
  const { data: a } = await supabase.from("articles").select("*").eq("id", params.id).maybeSingle<Article>();
  if (!a) return fail(404, "Article introuvable");
  const format = new URL(req.url).searchParams.get("format") ?? "md";
  const name = slugify(a.title) || "article";
  const { data: site } = await supabase.from("brand_profiles").select("content_language").eq("id", a.profile_id).maybeSingle<{ content_language?: string | null }>();
  const language = contentLanguage(site);

  if (format === "html" || format === "pdf") {
    const { data: img } = await supabase.from("article_images").select("path,alt").eq("article_id", a.id).eq("kind", "cover").eq("selected", true).maybeSingle<{ path: string; alt: string }>();
    const cover = img ? { url: supabase.storage.from("article-images").getPublicUrl(img.path).data.publicUrl, alt: img.alt } : null;
    if (format === "pdf") {
      return new Response(Buffer.from(await toPdf(a, cover, language)), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}.pdf"` } });
    }
    return new Response(toHtmlFile(a, cover, language), { headers: { "Content-Type": "text/html; charset=utf-8", "Content-Disposition": `attachment; filename="${name}.html"` } });
  }
  if (format === "docx") {
    const buf = await toDocx(a);
    return new Response(new Uint8Array(buf), {
      headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "Content-Disposition": `attachment; filename="${name}.docx"` },
    });
  }
  return new Response(toMarkdownFile(a), { headers: { "Content-Type": "text/markdown; charset=utf-8", "Content-Disposition": `attachment; filename="${name}.md"` } });
});
