import { dayKey } from "./game";
import { collectionStart, dailyQuote } from "./quote-collection";

// Public origin used for canonical URLs, the sitemap and social cards.
// Set NEXT_PUBLIC_SITE_URL to your production domain (e.g. https://example.com).
function resolveSiteUrl() {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel.replace(/\/+$/, "")}`;
  return "http://127.0.0.1:3000";
}

export const siteUrl = resolveSiteUrl();
export const siteName = "Verbatim";
// ~60 characters so Google shows the whole title; leads with the brand and
// the two generic searches it should match: "quote game" and "word game".
export const siteTitle =
  "Verbatim — Daily Quote Game & Word Puzzle | Guess the Quote";
// ~155 characters, the length Google shows in results.
export const siteDescription =
  "Play Verbatim, the free daily quote game and word puzzle. Rebuild a famous quote word for word in five chances. A new quote every day, no download needed.";
export const siteKeywords = [
  "verbatim",
  "verbatim game",
  "verbatim app",
  "verbatim word",
  "verbatim word game",
  "verbatim quote game",
  "verbatim today",
  "verbatim daily",
  "verbatim puzzle",
  "quote game",
  "word game",
  "daily quote game",
  "daily word game",
  "quote guessing game",
  "guess the quote",
  "famous quotes game",
  "finish the quote",
  "word puzzle",
  "free word game online",
];
// Names Google may show for the site and the game.
export const siteAlternateNames = [
  "Verbatim Today",
  "Verbatim Game",
  "Verbatim Quote Game",
  "Verbatim Word Game",
];

export const absoluteUrl = (path = "/") =>
  new URL(path, siteUrl + "/").toString();

/** Released puzzle days from the first puzzle through yesterday (UTC), newest first.
 * Today's answer stays hidden until a player finishes it, so it is excluded. */
export function releasedPastDays(now = new Date()) {
  const today = Date.parse(dayKey(now) + "T00:00:00Z");
  const days: string[] = [];
  for (
    let time = today - 86400000;
    time >= Date.parse(collectionStart + "T00:00:00Z");
    time -= 86400000
  )
    days.push(new Date(time).toISOString().slice(0, 10));
  return days;
}

export function isReleasedPastDay(day: string, now = new Date()) {
  return day >= collectionStart && day < dayKey(now);
}

export { dailyQuote };

/** Public puzzle number (#1 = first day), matching the in-game number. */
export const puzzleNumber = (day: string) =>
  Math.round(
    (Date.parse(day + "T00:00:00Z") -
      Date.parse(collectionStart + "T00:00:00Z")) /
      86400000,
  ) + 1;

export const longDay = (day: string) =>
  new Date(day + "T12:00:00Z").toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

/** Serialize JSON-LD safely for an inline <script>. */
export const jsonLd = (data: unknown) =>
  JSON.stringify(data).replace(/</g, "\\u003c");

/** BreadcrumbList so Google shows "Verbatim › Page" instead of a bare URL. */
export const breadcrumbLd = (name: string, path: string) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    {
      "@type": "ListItem",
      position: 1,
      name: siteName,
      item: absoluteUrl("/"),
    },
    { "@type": "ListItem", position: 2, name, item: absoluteUrl(path) },
  ],
});
