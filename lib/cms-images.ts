import type { SupabaseClient } from "@supabase/supabase-js";

export type StoredImage = {
  id: string; kind: "cover" | "inline"; path: string; alt: string; selected: boolean;
  wp_media_id: number | null; wp_media_url: string | null; sanity_asset_id: string | null; url: string;
};

/** Images d'un article, avec leur adresse publique. */
export async function loadImages(supabase: SupabaseClient, articleId: string): Promise<StoredImage[]> {
  const { data } = await supabase.from("article_images").select("id,kind,path,alt,selected,wp_media_id,wp_media_url,sanity_asset_id").eq("article_id", articleId);
  return (data ?? []).map((i) => ({ ...(i as Omit<StoredImage, "url">), url: supabase.storage.from("article-images").getPublicUrl(i.path).data.publicUrl }));
}

/** Images du corps réellement présentes dans le Markdown (`![alt](url)`). */
export function inlineImagesIn(markdown: string, images: StoredImage[]) {
  return images.filter((i) => i.kind === "inline" && markdown.includes(`(${i.url})`));
}

export async function fetchBytes(url: string) {
  const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`Image introuvable (${res.status})`);
  return { bytes: await res.arrayBuffer(), mime: res.headers.get("content-type")?.split(";")[0] || "image/jpeg" };
}

export const extOf = (path: string) => path.split(".").pop() || "jpg";
