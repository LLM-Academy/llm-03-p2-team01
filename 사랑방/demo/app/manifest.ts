import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return { name: "사랑방", short_name: "사랑방", lang: "ko", start_url: "/", display: "standalone", background_color: "#faf8f3", theme_color: "#faf8f3", icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }] };
}
