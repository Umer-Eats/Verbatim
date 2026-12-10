import { HomePage } from "@/components/home-page";
import { absoluteUrl, jsonLd, siteDescription, siteName } from "@/lib/site";

// Describes the game itself so search engines can match it to game queries.
const gameLd = {
  "@context": "https://schema.org",
  "@type": ["VideoGame", "WebApplication"],
  "@id": absoluteUrl("/#game"),
  name: siteName,
  alternateName: ["Verbatim Game", "Verbatim Quote Game", "Verbatim Word Game"],
  url: absoluteUrl("/"),
  description: siteDescription,
  image: absoluteUrl("/opengraph-image"),
  genre: ["Word game", "Puzzle", "Quote game", "Trivia"],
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
