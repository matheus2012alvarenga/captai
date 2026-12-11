import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

/** sitemap.xml com as páginas públicas. */
export default function sitemap(): MetadataRoute.Sitemap {
  const agora = new Date();
  return [
    { url: siteConfig.url, lastModified: agora, changeFrequency: "weekly", priority: 1 },
    { url: `${siteConfig.url}/termos`, lastModified: agora, changeFrequency: "yearly", priority: 0.3 },
    { url: `${siteConfig.url}/privacidade`, lastModified: agora, changeFrequency: "yearly", priority: 0.3 },
  ];
}
