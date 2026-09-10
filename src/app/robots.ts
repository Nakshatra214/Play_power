import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = process.env.NEXT_PUBLIC_APP_URL || "https://playpower-airbnb.vercel.app";

  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/search", "/listing/"],
      disallow: [
        "/admin",
        "/admin/*",
        "/account",
        "/trips",
        "/trips/*",
        "/host",
        "/host/*",
        "/messages",
        "/messages/*",
        "/profile",
        "/wishlist",
        "/become-host",
        "/api/*",
      ],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
