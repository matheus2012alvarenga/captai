import path from "node:path";
import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseWs = supabaseUrl.replace(/^http/, "ws");
const https = (process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("https://");

/**
 * Content-Security-Policy: lista do que o navegador pode carregar. Se alguém conseguir injetar
 * código na página, ele não consegue mandar dados para outros sites nem carregar scripts de fora.
 * Domínios externos usados: Supabase (API + tempo real), IBGE e OpenStreetMap (mapa do onboarding).
 * Stripe e Google são só redirecionamentos (não carregam nada aqui dentro).
 * 'unsafe-inline' em scripts é necessário para os scripts que o Next coloca na página sem
 * deixar tudo dinâmico (o que derrubaria o desempenho); os demais bloqueios continuam valendo.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.tile.openstreetmap.org",
  "font-src 'self' data:",
  `connect-src 'self' ${supabaseUrl} ${supabaseWs} https://servicodados.ibge.gov.br${dev ? " ws://localhost:*" : ""}`,
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "media-src 'self'",
  "object-src 'none'",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  `form-action 'self' ${supabaseUrl} https://checkout.stripe.com https://billing.stripe.com https://accounts.google.com`,
  ...(https ? ["upgrade-insecure-requests"] : []),
].join("; ");

/** Cabeçalhos de segurança aplicados em todas as páginas. */
const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Isola a janela do site de abas abertas por outros sites (contra ataques entre janelas)
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  {
    key: "Permissions-Policy",
    value: 'camera=(), microphone=(), geolocation=(), usb=(), bluetooth=(), serial=(), interest-cohort=(), browsing-topics=(), payment=(self "https://checkout.stripe.com")',
  },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

/** Respostas com dados do usuário nunca ficam em cache compartilhado (proxy/CDN). */
const privateHeaders = [{ key: "Cache-Control", value: "private, no-store" }];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Metadados (title, description, og) sempre no <head>, para qualquer robô ou ferramenta de SEO
  htmlLimitedBots: /.*/,
  // O projeto tem dois package-lock (site e whatsapp-worker): fixa a raiz para o Next não se confundir
  outputFileTracingRoot: path.join(__dirname),
  experimental: {
    serverActions: {
      // Limite do corpo das ações (o maior uso é importar 5.000 contatos)
      bodySizeLimit: "2mb",
      // Só aceita ações vindas do próprio domínio (proteção extra contra CSRF)
      allowedOrigins: [new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").host],
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/app/:path*", headers: privateHeaders },
      { source: "/assinar", headers: privateHeaders },
    ];
  },
};

export default nextConfig;
