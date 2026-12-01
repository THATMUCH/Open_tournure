import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : "https://*.supabase.co";

// Politique de contenu : d'abord en simple rapport (Report-Only) pour la vérifier sur le site réel sans rien casser.
// Next.js needs inline scripts. Images come from Supabase Storage. Fonts are self-hosted.
const csp = [
  "default-src 'self'",
  `img-src 'self' data: blob: https: ${supabase}`,
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  `connect-src 'self' ${supabase} ${supabase.replace(/^https/, "wss")}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Content-Security-Policy-Report-Only", value: csp },
];

const nextConfig: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  // Les profils de marque s'appellent maintenant des sites
  async redirects() {
    return [
      { source: "/profils", destination: "/sites", permanent: true },
      { source: "/profils/:path*", destination: "/sites/:path*", permanent: true },
      // Stratégie et Articles forment la page Contenu
      { source: "/strategie", destination: "/contenu", permanent: true },
      { source: "/articles", destination: "/contenu", permanent: true },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Pages d'authentification : jamais dans un cache partagé
      { source: "/connexion", headers: [{ key: "Cache-Control", value: "private, no-store" }] },
      { source: "/auth/:path*", headers: [{ key: "Cache-Control", value: "private, no-store" }] },
    ];
  },
};

export default withNextIntl(nextConfig);
