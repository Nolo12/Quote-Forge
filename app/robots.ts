import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/pricing"],
        disallow: ["/app", "/login", "/register", "/forgot-password", "/reset-password", "/auth", "/api"]
      }
    ],
    sitemap: `${siteUrl}/sitemap.xml`
  };
}
