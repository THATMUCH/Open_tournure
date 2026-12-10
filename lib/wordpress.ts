import { normalizeUrl } from "./fetch-page";
import { safeFetch } from "./safe-fetch";
import { detectSeoPlugin, seoPluginMeta } from "./seo-plugins";

export type WpCredentials = { siteUrl: string; username: string; appPassword: string };

function endpoint(siteUrl: string, path: string) {
  const base = normalizeUrl(siteUrl);
  return `${base.origin}${base.pathname.replace(/\/$/, "")}/wp-json/wp/v2/${path}`;
}

function auth(c: WpCredentials) {
  return "Basic " + Buffer.from(`${c.username}:${c.appPassword.replace(/\s+/g, "")}`).toString("base64");
}

/** Droits du compte WordPress (créer des articles, envoyer des images) ; sert au test de connexion. */
export async function accountCapabilities(c: WpCredentials) {
  const res = await safeFetch(endpoint(c.siteUrl, "users/me?context=edit"), { headers: { Authorization: auth(c) }, timeoutMs: 12000 });
  if (!res.ok) throw new Error(res.status === 401 ? "Identifiants refusés par WordPress" : `WordPress a répondu ${res.status}`);
  const me = (await res.json()) as { name?: string; capabilities?: Record<string, boolean> };
  return { name: me.name ?? c.username, caps: me.capabilities ?? {} };
}

/** Supprime définitivement un article (le brouillon de test). */
export async function deletePost(c: WpCredentials, id: number) {
  const res = await safeFetch(endpoint(c.siteUrl, `posts/${id}?force=true`), { method: "DELETE", headers: { Authorization: auth(c) }, timeoutMs: 15000 });
  if (!res.ok) throw new Error(`WordPress a répondu ${res.status}`);
}

/** Vérifie les identifiants (mot de passe d'application WordPress). */
export async function testConnection(c: WpCredentials) {
  const res = await safeFetch(endpoint(c.siteUrl, "users/me?context=edit"), {
    headers: { Authorization: auth(c) },
    timeoutMs: 12000,
  });
  if (!res.ok) throw new Error(res.status === 401 ? "Identifiants refusés par WordPress" : `WordPress a répondu ${res.status}`);
  const me = (await res.json()) as { name?: string };
  return me.name ?? c.username;
}

export type WpTerm = { id: number; name: string };

async function listTaxonomy(c: WpCredentials, kind: "categories" | "tags"): Promise<WpTerm[]> {
  const res = await safeFetch(endpoint(c.siteUrl, `${kind}?per_page=100&orderby=name&order=asc&_fields=id,name`), {
    headers: { Authorization: auth(c) },
    timeoutMs: 12000,
  });
  if (!res.ok) throw new Error(`WordPress a répondu ${res.status}`);
  return ((await res.json()) as WpTerm[]).map((t) => ({ id: t.id, name: decodeEntities(t.name) }));
}

function decodeEntities(s: string) {
  return s.replace(/&amp;/g, "&").replace(/&#0?39;|&rsquo;|&#8217;/g, "’").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

/** Catégories et étiquettes existantes sur le site WordPress. */
export async function listTerms(c: WpCredentials) {
  const [categories, tags] = await Promise.all([listTaxonomy(c, "categories"), listTaxonomy(c, "tags")]);
  return { categories, tags };
}

/** Crée une étiquette (ou renvoie celle qui existe déjà) et renvoie son identifiant. */
export async function ensureTag(c: WpCredentials, name: string) {
  const res = await safeFetch(endpoint(c.siteUrl, "tags"), {
    method: "POST",
    headers: { Authorization: auth(c), "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
    timeoutMs: 12000,
  });
  const data = (await res.json().catch(() => ({}))) as { id?: number; code?: string; data?: { term_id?: number } };
  if (res.ok && data.id) return data.id;
  if (data.code === "term_exists" && data.data?.term_id) return data.data.term_id;
  throw new Error(`Étiquette « ${name} » refusée par WordPress (${res.status})`);
}

/** Envoie une image dans la médiathèque WordPress, avec son texte alternatif. */
export async function uploadMedia(c: WpCredentials, file: { bytes: ArrayBuffer; mime: string; filename: string; alt: string; title?: string }) {
  const res = await safeFetch(endpoint(c.siteUrl, "media"), {
    method: "POST",
    headers: { Authorization: auth(c), "Content-Type": file.mime, "Content-Disposition": `attachment; filename="${file.filename.replace(/[^\w.-]/g, "_")}"` },
    body: new Uint8Array(file.bytes),
    timeoutMs: 60000,
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`WordPress a refusé l'image (${res.status}) : ${body.slice(0, 160)}`);
  }
  const media = (await res.json()) as { id: number; source_url: string };
  // Texte alternatif et titre : une seconde requête, l'envoi du fichier ne les accepte pas
  await safeFetch(endpoint(c.siteUrl, `media/${media.id}`), {
    method: "POST",
    headers: { Authorization: auth(c), "Content-Type": "application/json" },
    body: JSON.stringify({ alt_text: file.alt, title: file.title ?? file.alt }),
    timeoutMs: 15000,
  }).catch(() => undefined);
  return { id: media.id, url: media.source_url };
}

/** Fills Yoast, Rank Math or SEOPress fields when the plugin is visible on the REST index. A missing plugin is not an error. */
export async function syncSeoPlugin(c: WpCredentials, postId: number, input: { keyword?: string; title?: string; description?: string }) {
  const base = normalizeUrl(c.siteUrl);
  const index = await safeFetch(`${base.origin}/wp-json/`, { timeoutMs: 8000 });
  if (!index.ok) return null;
  const body = (await index.json()) as { namespaces?: string[] };
  const plugin = detectSeoPlugin(body.namespaces ?? []);
  if (!plugin) return null;
  const res = await safeFetch(endpoint(c.siteUrl, `posts/${postId}`), {
    method: "POST",
    headers: { Authorization: auth(c), "Content-Type": "application/json" },
    body: JSON.stringify({ meta: seoPluginMeta(plugin, input) }),
    timeoutMs: 12000,
  });
  if (!res.ok) throw new Error(`The SEO plugin did not save the meta (${res.status}). The post itself was published.`);
  return plugin;
}

/** Crée ou met à jour un article WordPress. */
export async function upsertPost(
  c: WpCredentials,
  post: { id?: number | null; title: string; html: string; excerpt?: string; slug?: string; status: "draft" | "publish" | "future"; dateGmt?: string; featuredMedia?: number; categories?: number[]; tags?: number[] },
) {
  const res = await safeFetch(endpoint(c.siteUrl, post.id ? `posts/${post.id}` : "posts"), {
    method: "POST",
    headers: { Authorization: auth(c), "Content-Type": "application/json" },
    body: JSON.stringify({ title: post.title, content: post.html, excerpt: post.excerpt ?? "", slug: post.slug, status: post.status, ...(post.dateGmt ? { date_gmt: post.dateGmt } : {}), ...(post.featuredMedia ? { featured_media: post.featuredMedia } : {}), ...(post.categories?.length ? { categories: post.categories } : {}), ...(post.tags?.length ? { tags: post.tags } : {}) }),
    timeoutMs: 20000,
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`WordPress a refusé l'article (${res.status}) : ${body.slice(0, 200)}`);
  }
  const data = (await res.json()) as { id: number; link: string; status: string };
  return data;
}
