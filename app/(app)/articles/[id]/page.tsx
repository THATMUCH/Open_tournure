import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProfiles, getSession, imagesLeftOf } from "@/lib/session";
import type { Article, ArticleImage, SocialPost } from "@/lib/types";
import { ArticleWorkspace } from "./workspace";

export const metadata = { title: "Article" };

export default async function ArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: article }, profiles, { data: imgs, error: imgError }, { account }, { data: social, error: socialError }] = await Promise.all([
    supabase.from("articles").select("*").eq("id", id).maybeSingle<Article>(),
    getProfiles(),
    supabase.from("article_images").select("*").eq("article_id", id).order("created_at", { ascending: false }).returns<ArticleImage[]>(),
    getSession(),
    supabase.from("article_social_posts").select("id,article_id,network,content,updated_at").eq("article_id", id).returns<SocialPost[]>(),
  ]);
  if (!article) notFound();
  const profile = profiles.find((p) => p.id === article.profile_id);
  if (!profile) notFound();
  const images = (imgs ?? []).map((i) => ({ ...i, url: supabase.storage.from("article-images").getPublicUrl(i.path).data.publicUrl }));
  const imagesLeft = imagesLeftOf(account);
  return <ArticleWorkspace initial={article} profile={profile} images={images} imagesLeft={imagesLeft} imagesReady={!imgError} socialPosts={social ?? []} socialReady={!socialError} />;
}
