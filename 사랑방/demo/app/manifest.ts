import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return { name: "온기마실", short_name: "온기마실", lang: "ko", start_url: "/", display: "standalone", background_color: "#0c4a60", theme_color: "#0c4a60", icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }] };
}
