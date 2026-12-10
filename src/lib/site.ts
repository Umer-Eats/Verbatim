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
export const siteTitle = "Verbatim — The Daily Quote Game";
export const siteDescription =
  "Verbatim is a free daily quote game. Rebuild a famous quote word for word in five chances, follow color clues from cold to verbatim, and climb the leaderboard. A new word puzzle every day.";
export const siteKeywords = [
  "verbatim",
  "verbatim game",
  "verbatim app",
  "verbatim word game",
  "verbatim quote game",
  "verbatim daily",
  "verbatim puzzle",
  "daily quote game",
  "quote guessing game",
  "famous quotes game",
  "daily word game",
  "word puzzle",
  "guess the quote",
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
