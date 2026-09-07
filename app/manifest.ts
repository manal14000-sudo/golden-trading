import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "التداول الذهبي",
    short_name: "التداول الذهبي",
    description: "منصة التداول الذهبي",
    start_url: "/",
    display: "standalone",
    background_color: "#0f1115",
    theme_color: "#d8aa19",
    orientation: "portrait-primary",
    lang: "ar",
    dir: "rtl",
  };
}
