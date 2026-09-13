import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "التداول الذهبي",
    short_name: "التداول الذهبي",
    description: "منصة التداول الذهبي",

    start_url: "/login",
    scope: "/",

    display: "standalone",

    background_color: "#0f1115",
    theme_color: "#d8aa19",

    orientation: "portrait-primary",
    lang: "ar",
    dir: "rtl",

    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
