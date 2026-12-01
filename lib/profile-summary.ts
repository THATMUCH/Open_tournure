import { completeness } from "./completeness";
import type { BrandProfile, ProfileSummary } from "./types";

export function toSummary(p: BrandProfile): ProfileSummary {
  return {
    id: p.id, name: p.name, site_url: p.site_url, keywords: p.keywords, tones: p.tones, address: p.address,
    words_avoided: p.words_avoided, default_length: p.default_length, content_language: p.content_language === "en" ? "en" : "fr",
    publish_per_week: p.publish_per_week, publish_weeks: p.publish_weeks, auto_publish: p.auto_publish,
    sources_count: p.sources.length, examples_count: p.examples.length, completeness: completeness(p).pct,
  };
}
