import type { Metadata } from "next";
import Link from "next/link";
import { ContentShell } from "@/components/content-shell";
import {
  absoluteUrl,
  breadcrumbLd,
  dailyQuote,
  jsonLd,
  longDay,
  puzzleNumber,
  releasedPastDays,
  siteName,
} from "@/lib/site";

// A new puzzle joins the archive each day at midnight UTC.
export const revalidate = 3600;

const title = "Past Verbatim Puzzles — Play Every Daily Quote Game";
const description =
  "Missed a day? Play every past Verbatim puzzle. Each one is a famous quote from speeches, novels and history to rebuild word for word in five chances.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/quotes" },
  openGraph: { type: "website", siteName, url: "/quotes", title, description },
};

export default function QuotesPage() {
  // Only author and date are public before solving; quote text stays hidden.
  const entries = releasedPastDays().map((day) => ({
    day,
    number: puzzleNumber(day),
    author: dailyQuote(day).author,
  }));
  const listLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    description,
    url: absoluteUrl("/quotes"),
    isPartOf: { "@id": absoluteUrl("/#website") },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: entries.length,
      itemListElement: entries.map(({ day, number, author }, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: absoluteUrl(`/quote-book/${day}`),
        name: `Verbatim #${number} — a quote by ${author}`,
      })),
    },
  };

  return (
    <ContentShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd([listLd, breadcrumbLd("Past puzzles", "/quotes")]),
        }}
      />
      <article className="content-article">
        <p className="content-kicker">Verbatim puzzle archive</p>
        <h1>Past Verbatim puzzles</h1>
        <p className="content-lead">
          Every daily quote from the Verbatim word game, newest first. Pick a
          day, see who said it, and rebuild their words verbatim. Or{" "}
          <Link href="/?view=game">play today’s quote</Link>.
        </p>
        {entries.length ? (
          <ol className="content-quotes">
            {entries.map(({ day, number, author }) => (
              <li key={day}>
                <Link href={`/quote-book/${day}`}>
                  <strong>Verbatim #{number}</strong>
                  <span>
                    A quote by {author} ·{" "}
                    <time dateTime={day}>{longDay(day)}</time>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        ) : (
          <p>The first puzzle is still in play. Check back tomorrow.</p>
        )}
      </article>
    </ContentShell>
  );
}
