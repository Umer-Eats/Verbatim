import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { QuoteDetail } from "@/components/quote-detail";
import {
  absoluteUrl,
  breadcrumbLd,
  dailyQuote,
  isReleasedPastDay,
  jsonLd,
  longDay,
  puzzleNumber,
  siteName,
} from "@/lib/site";

type Props = { params: Promise<{ day: string }> };

const validDay = (day: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(day) &&
  Number.isFinite(Date.parse(day)) &&
  new Date(day).toISOString().slice(0, 10) === day;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { day } = await params;
  const path = `/quote-book/${day}`;
  // Today's and future puzzles get generic, non-indexed metadata.
  if (!validDay(day) || !isReleasedPastDay(day))
    return {
      title: `Verbatim quote for ${validDay(day) ? longDay(day) : day}`,
      alternates: { canonical: path },
      robots: { index: false, follow: true },
    };
  // Only the author and date are public before solving: never the quote text.
  const { author } = dailyQuote(day);
  const title = `Verbatim #${puzzleNumber(day)} — A Quote by ${author} (${longDay(day)})`;
  const description = `Play Verbatim #${puzzleNumber(day)} from ${longDay(day)}: rebuild a famous quote by ${author} word for word in five chances. A free daily quote game.`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: { type: "article", siteName, url: path, title, description },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function QuotePage({ params }: Props) {
  const { day } = await params;
  if (!validDay(day)) notFound();
  const released = isReleasedPastDay(day);
  return (
    <>
      {released && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLd([
              breadcrumbLd(
                `Verbatim #${puzzleNumber(day)}`,
                `/quote-book/${day}`,
              ),
              {
                "@context": "https://schema.org",
                "@type": "WebPage",
                name: `Verbatim #${puzzleNumber(day)} — a quote by ${dailyQuote(day).author}`,
                url: absoluteUrl(`/quote-book/${day}`),
                datePublished: day,
                about: {
                  "@type": "Person",
                  name: dailyQuote(day).author,
                },
                isPartOf: { "@id": absoluteUrl("/#website") },
                mainEntity: { "@id": absoluteUrl("/#game") },
              },
            ]),
          }}
        />
      )}
      <QuoteDetail day={day} />
    </>
  );
}
