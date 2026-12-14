import type { Metadata } from "next";
import Link from "next/link";
import { ContentShell } from "@/components/content-shell";
import { absoluteUrl, breadcrumbLd, jsonLd, siteName } from "@/lib/site";

const title = "How to Play Verbatim — Daily Quote & Word Game Rules";
const description =
  "Learn how to play Verbatim, the free daily quote word game: arrange the words of a famous quote, read the color clues, use a hint, and solve it in five chances or fewer.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/how-to-play" },
  openGraph: {
    type: "article",
    siteName,
    url: "/how-to-play",
    title,
    description,
  },
};

const faqs = [
  {
    q: "What is Verbatim?",
    a: "Verbatim is a free daily quote game you play in your browser. Each day everyone gets the same famous quote with its words scattered. Your goal is to rebuild it word for word, which is what verbatim means.",
  },
  {
    q: "Is there a Verbatim app?",
    a: "Verbatim runs as a web app, so there is nothing to download. Open it on any phone, tablet or computer. On mobile you can add it to your home screen from the browser menu to launch it like an app.",
  },
  {
    q: "How many chances do I get?",
    a: "Five. Every submission costs one chance and the optional hint costs one. Your score is the number of chances you used, so a lower score is better. Missing the quote scores six.",
  },
  {
    q: "What do the colors mean?",
    a: "Green means the word is correct and in the right place. Yellow, orange and red run from warm to cold: they estimate how close a word is by spelling, position and meaning. Capitalization and punctuation never count against you.",
  },
  {
    q: "When is there a new quote?",
    a: "A new Verbatim quote is released every day at midnight UTC. Past puzzles stay playable in the Quote Book and the puzzle archive.",
  },
  {
    q: "Is Verbatim free?",
    a: "Yes. You can play as a guest with no account. Creating an account puts you on the leaderboard and keeps your history across devices.",
  },
];

const faqLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  url: absoluteUrl("/how-to-play"),
  mainEntity: faqs.map(({ q, a }) => ({
    "@type": "Question",
    name: q,
    acceptedAnswer: { "@type": "Answer", text: a },
  })),
};

const howToLd = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  name: "How to play Verbatim",
  description,
  step: [
    "Open today’s quote and read who said it.",
    "Drag or tap the scattered words into the empty boxes.",
    "Submit and read the color clues, from cold red to verbatim green.",
    "Trade one chance for a hint if you are stuck.",
    "Solve the quote word for word within five chances.",
  ].map((text, index) => ({
    "@type": "HowToStep",
    position: index + 1,
    text,
  })),
};

export default function HowToPlayPage() {
  return (
    <ContentShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd([
            faqLd,
            howToLd,
            breadcrumbLd("How to play", "/how-to-play"),
          ]),
        }}
      />
      <article className="content-article">
        <p className="content-kicker">Verbatim game guide</p>
        <h1>How to play Verbatim</h1>
        <p className="content-lead">
          Verbatim is a daily quote game. One famous quote. Five chances. Put
          its words back in order, exactly as they were said or written.
        </p>

        <h2>The rules</h2>
        <ol>
          <li>
            <strong>Find the missing words.</strong> You see who said the quote
            and a row of empty boxes. Drag a word onto a box, or tap a word and
            then a box. The word bank holds every word in the quote plus six
            decoys.
          </li>
          <li>
            <strong>Follow the colors.</strong> After each guess, every word
            turns a color. Green is correct. Yellow, orange and red run from
            close to far away.
          </li>
          <li>
            <strong>Make every word count.</strong> You have five chances. Each
            guess uses one, and so does the one-time hint.
          </li>
          <li>
            <strong>Score low.</strong> Your score is the number of chances you
            used. Lower is better, and the leaderboard ranks the lowest totals.
          </li>
        </ol>

        <h2>Frequently asked questions</h2>
        <dl className="content-faq">
          {faqs.map(({ q, a }) => (
            <div key={q}>
              <dt>{q}</dt>
              <dd>{a}</dd>
            </div>
          ))}
        </dl>

        <p className="content-cta">
          <Link className="primary-button" href="/?view=game">
            Play today’s quote
          </Link>
          <Link className="text-button" href="/quotes">
            Play past puzzles →
          </Link>
        </p>
      </article>
    </ContentShell>
  );
}
