import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

/** Manifesto (permite "Adicionar à tela inicial" no celular). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: siteConfig.name,
    short_name: siteConfig.name.length > 12 ? "Prospecção" : siteConfig.name,
    description: siteConfig.description,
    start_url: "/app",
    display: "standalone",
    background_color: "#f2f2f2",
    theme_color: "#0e0f12",
    lang: "pt-BR",
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
