import type { ContentLanguage } from "./content-language";

export type Address = "tu" | "vous";
export type Intent = "informer" | "comparer" | "acheter";
export type ArticleStatus = "brouillon" | "brouillon_cms" | "planifie" | "publie";

export type ImageStyle = { style?: string; palette?: string[]; mood?: string; avoid?: string[]; notes?: string; aspect?: "16:9" | "4:3" | "1:1" };

export type ArticleImage = { id: string; article_id: string; kind: "cover" | "inline"; path: string; prompt: string; alt: string; selected: boolean; created_at: string; url?: string };

export type Source = { url?: string; title: string; text: string; fetched_at?: string };
export type Example = { title: string; url?: string; text: string };
export type Author = { name?: string; role?: string; bio?: string; url?: string };
export type SeoRules = { single_h1: boolean; h2_every_300: boolean; faq: boolean; toc: boolean };

export type BrandProfile = {
  id: string;
  user_id: string;
  name: string;
  site_url: string | null;
  tones: string[];
  address: Address;
  /** Language of generated articles. Missing values are treated as French. */
  content_language?: ContentLanguage;
  words_preferred: string[];
  words_avoided: string[];
  instructions: string | null;
  sector: string | null;
  audience: string | null;
  offers: string[];
  usp: string | null;
  competitors: string[];
  keywords: string[];
  default_length: number;
  seo_rules: SeoRules;
  priority_pages: string[];
  sources: Source[];
  examples: Example[];
  author: Author;
  image_style: ImageStyle;
  publish_per_week: number;
  publish_weeks: number;
  auto_publish: boolean;
  created_at: string;
  updated_at: string;
};

export type OutlineItem = { level: 2 | 3; text: string };

export type Article = {
  id: string;
  user_id: string;
  profile_id: string;
  keyword: string;
  intent: Intent;
  target_length: number;
  title: string;
  outline: OutlineItem[];
  content_md: string;
  meta_title: string | null;
  meta_description: string | null;
  status: ArticleStatus;
  seo_score: number | null;
  word_count: number;
  wp_post_id: number | null;
  published_url: string | null;
  created_at: string;
  updated_at: string;
};

export type Account = {
  user_id: string;
  display_name: string | null;
  company: string | null;
  plan: "essai" | "essentiel" | "image";
  subscription_status?: "none" | "trialing" | "active" | "past_due" | "canceled";
  stripe_customer_id?: string | null;
  current_period_end?: string | null;
  cancel_at?: string | null;
  ai_model?: string | null;
  monthly_credits: number;
  credits_used: number;
  monthly_images: number;
  images_used: number;
  monthly_analyses: number;
  analyses_used: number;
  period_start: string;
};

export const STATUS_LABEL: Record<ArticleStatus, string> = {
  brouillon: "Brouillon",
  brouillon_cms: "Brouillon CMS",
  planifie: "Planifié",
  publie: "Publié",
};

export const STATUS_BADGE: Record<ArticleStatus, string> = {
  brouillon: "badge badge-neutral",
  brouillon_cms: "badge badge-warn",
  planifie: "badge badge-info",
  publie: "badge badge-ok",
};

export const INTENT_LABEL: Record<Intent, { label: string; desc: string }> = {
  informer: { label: "S’informer", desc: "Comprendre, apprendre à faire" },
  comparer: { label: "Comparer", desc: "Choisir avant d’acheter" },
  acheter: { label: "Acheter", desc: "Passer à l’action" },
};

export type TopicStatus = "propose" | "valide" | "ecarte" | "en_redaction" | "pret" | "publie" | "echec";

export type StrategyTopic = {
  id: string;
  profile_id: string;
  keyword: string;
  title: string;
  reason: string;
  intent: Intent;
  source: "ia" | "manuel";
  planned_for: string | null;
  status: TopicStatus;
  article_id: string | null;
  created_at: string;
};

export type CmsKind = "wordpress" | "sanity";
export type WpTerms = { categories: { id: number; name: string }[]; tags: { id: number; name: string }[] };

/** Site de publication d'un profil : WordPress prime s'il y en a plusieurs (comme à la publication). */
export const preferredCms = (kinds: CmsKind[] | undefined): CmsKind | null =>
  kinds?.includes("wordpress") ? "wordpress" : kinds?.[0] ?? null;

/** Version légère d'un profil, gardée dans le store client (sans les textes de sources et d'exemples). */
export type ProfileSummary = Pick<BrandProfile, "id" | "name" | "site_url" | "keywords" | "tones" | "address" | "content_language" | "words_avoided" | "default_length" | "publish_per_week" | "publish_weeks" | "auto_publish"> & {
  sources_count: number;
  examples_count: number;
  completeness: number;
};

export type KeywordOpportunity = {
  id: string;
  profile_id: string;
  keyword: string;
  intent: Intent;
  reason: string;
  source: "concurrent" | "suggestion";
  competitor: string;
  status: "nouveau" | "ajoute" | "ecarte";
  created_at: string;
};

export type SocialPost = { id: string; article_id: string; network: "linkedin" | "instagram" | "facebook" | "x"; content: string; updated_at: string };
