export type SeoPlugin = "yoast" | "rankmath" | "seopress";

/** Reads the WordPress REST namespace list and names the SEO plugin, if one is installed. */
export function detectSeoPlugin(namespaces: string[]): SeoPlugin | null {
  const list = namespaces.map((n) => n.toLowerCase());
  if (list.some((n) => n.startsWith("yoast") || n.includes("wpseo"))) return "yoast";
  if (list.some((n) => n.startsWith("rankmath"))) return "rankmath";
  if (list.some((n) => n.startsWith("seopress"))) return "seopress";
  return null;
}

/** Meta keys the plugin reads. Unknown plugins return an empty object so publishing still works. */
export function seoPluginMeta(plugin: SeoPlugin | null, input: { keyword?: string; title?: string; description?: string }) {
  if (!plugin) return {};
  if (plugin === "yoast") {
    return {
      yoast_wpseo_focuskw: input.keyword ?? "",
      yoast_wpseo_title: input.title ?? "",
      yoast_wpseo_metadesc: input.description ?? "",
    };
  }
  if (plugin === "rankmath") {
    return {
      rank_math_focus_keyword: input.keyword ?? "",
      rank_math_title: input.title ?? "",
      rank_math_description: input.description ?? "",
    };
  }
  return {
    _seopress_analysis_target_kw: input.keyword ?? "",
    _seopress_titles_title: input.title ?? "",
    _seopress_titles_desc: input.description ?? "",
  };
}
