import type { MetadataRoute } from "next";

// PWA: ажилтнууд нүүр дэлгэцдээ нэмж болно
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MCSTechNight Show · Season 5",
    short_name: "MCSTechNight",
    description: "MCSTechNight Show, Season 5 by TechPack",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0d1a3d",
    theme_color: "#0d1a3d",
    icons: [
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
