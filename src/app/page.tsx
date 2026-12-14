import { HomePage } from "@/components/home-page";
import {
  absoluteUrl,
  jsonLd,
  siteAlternateNames,
  siteDescription,
  siteKeywords,
  siteName,
} from "@/lib/site";

// Describes the game itself so search engines can match it to game queries.
const gameLd = {
  "@context": "https://schema.org",
  "@type": ["VideoGame", "WebApplication"],
  "@id": absoluteUrl("/#game"),
  name: siteName,
  alternateName: siteAlternateNames,
  url: absoluteUrl("/"),
  description: siteDescription,
  image: absoluteUrl("/opengraph-image"),
  genre: ["Word game", "Quote game", "Puzzle", "Trivia"],
  keywords: siteKeywords.join(", "),
  gamePlatform: "Web browser",
  playMode: "SinglePlayer",
  applicationCategory: "GameApplication",
  operatingSystem: "Any",
  browserRequirements: "Requires JavaScript",
  inLanguage: "en",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  isPartOf: { "@id": absoluteUrl("/#website") },
};

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(gameLd) }}
      />
      <HomePage />
    </>
  );
}
