import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

/** robots.txt — só as páginas públicas são indexadas; a área logada e as APIs ficam de fora. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/app", "/api", "/auth", "/assinar", "/entrar", "/cadastro"] }],
    sitemap: `${siteConfig.url}/sitemap.xml`,
    host: siteConfig.url,
  };
}
