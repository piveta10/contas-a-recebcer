import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Fiado – Tintas",
    short_name: "Fiado",
    description: "Controle simples de contas a receber",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f6f4",
    theme_color: "#1d4ed8",
    lang: "pt-BR",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
