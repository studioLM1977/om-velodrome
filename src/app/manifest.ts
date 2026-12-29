import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "OM — Nuit du Vélodrome",
    short_name: "OM Vélodrome",
    description:
      "Calendrier, scores en direct, classements, effectif et statistiques de l'Olympique de Marseille.",
    start_url: "/",
    display: "standalone",
    background_color: "#060D1A",
    theme_color: "#060D1A",
    lang: "fr",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icons/icon-192.png?v=2026-2",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png?v=2026-2",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png?v=2026-2",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
