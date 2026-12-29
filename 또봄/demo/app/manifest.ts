import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return { name: "또봄", short_name: "또봄", lang: "ko", start_url: "/", display: "standalone", background_color: "#faf8f3", theme_color: "#faf8f3", icons: [192, 512].map((n) => ({ src: `/app-icon-${n}.png`, sizes: `${n}x${n}`, type: "image/png" })) };
}
