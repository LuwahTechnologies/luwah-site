import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Keep the admin, the status page and API routes out of search.
      disallow: ["/studio", "/status", "/api/"],
    },
    sitemap: "https://luwahtechnologies.com/sitemap.xml",
  };
}
