import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "KKG ERP — Command Center",
    short_name: "KKG",
    description: "KKG enterprise business platform for customers, products, sales, payments, HR, and reporting.",
    start_url: "/",
    display: "standalone",
    background_color: "#060911",
    theme_color: "#060911",
    icons: [
      {
        src: "/kkg-logo.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/kkg-logo.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
