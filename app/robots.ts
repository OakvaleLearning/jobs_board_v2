import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/tokens";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/jobs", "/docs", "/terms", "/privacy"],
      // Signed-in areas and APIs have nothing for search engines.
      disallow: ["/worker", "/employer", "/admin", "/agent", "/account", "/api", "/reset-password"],
    },
    sitemap: appUrl("/sitemap.xml"),
  };
}
