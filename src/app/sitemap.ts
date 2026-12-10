import type { MetadataRoute } from "next";
import { absoluteUrl, releasedPastDays } from "@/lib/site";

// Past quote pages are added as each day is released; refresh hourly.
export const revalidate = 3600;

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const days = releasedPastDays(now);
  return [
    {
      url: absoluteUrl("/"),
      lastModified: today,
      changeFrequency: "daily",
      priority: 1,
      images: [absoluteUrl("/opengraph-image")],
    },
    {
      url: absoluteUrl("/how-to-play"),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: absoluteUrl("/quotes"),
      lastModified: days[0] ?? today,
      changeFrequency: "daily",
      priority: 0.8,
    },
    ...days.map((day) => ({
      url: absoluteUrl(`/quote-book/${day}`),
      lastModified: day,
      changeFrequency: "yearly" as const,
      priority: 0.6,
    })),
  ];
}
