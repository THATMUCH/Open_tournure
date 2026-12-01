import { aiError, api, dbError, fail } from "@/lib/api";
import { aiFor } from "@/lib/ai";
import { keepAliveJson } from "@/lib/keepalive";
import { SOCIAL_LOCKED, canUseSocial } from "@/lib/plans";
import { SOCIAL_SCHEMA, normalizePosts, socialPrompt } from "@/lib/social";
import { socialBody } from "@/lib/schemas";
import type { Article, BrandProfile } from "@/lib/types";

export const maxDuration = 120;

/** Écrit les textes pour les réseaux demandés à partir de l'article, et remplace ceux qui existaient. Forfait Complet. */
export const POST = api({ body: socialBody, limit: ["reseaux", 40, 3600] }, async ({ supabase, body, params }) => {
  const { data: acc } = await supabase.from("accounts").select("plan").maybeSingle<{ plan: string }>();
  if (!canUseSocial(acc?.plan)) return fail(403, SOCIAL_LOCKED);
  const { data: article } = await supabase.from("articles").select("*").eq("id", params.id).maybeSingle<Article>();
  if (!article) return fail(404, "Article introuvable");
  if (!article.content_md.trim()) return fail(400, "Rédigez d'abord l'article : les textes s'appuient sur son contenu.");
  const { data: profile } = await supabase.from("brand_profiles").select("*").eq("id", article.profile_id).maybeSingle<BrandProfile>();
  if (!profile) return fail(404, "Site introuvable");

  const networks = [...new Set(body.networks)];
  const { system, user } = socialPrompt(profile, article, networks, body.instruction);
  // Quelques réseaux à la suite peuvent prendre 20 à 40 secondes : réponse en flux pour ne pas être coupée par le proxy
  return keepAliveJson(async () => {
    try {
      const ai = await aiFor(supabase);
      const out = await ai.completeJson<{ posts: { network: string; content: string }[] }>(system, user, SOCIAL_SCHEMA, 5000);
      const posts = normalizePosts(out.posts, networks);
      if (!posts.length) return fail(502, "Aucun texte n'a été proposé, réessayez.");
      const { data, error } = await supabase.from("article_social_posts")
        .upsert(posts.map((p) => ({ article_id: article.id, ...p })), { onConflict: "article_id,network" })
        .select("id,article_id,network,content,updated_at");
      if (error) dbError(error, "reseaux.upsert");
      return { posts: data };
    } catch (e) {
      return aiError(e, "reseaux.generate", "La rédaction des textes a échoué, réessayez.");
    }
  });
});

