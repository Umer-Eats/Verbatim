"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, ChevronDown, LoaderCircle } from "lucide-react";
import Link from "next/link";
import type { BookEntry, BookPage } from "@/lib/quote-book";

type Request = (url: string, options?: RequestInit) => Promise<unknown>;
export function formatDay(day: string) {
  return new Date(day + "T12:00:00Z").toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function QuoteBook({
  request,
  revision,
  onPlay,
  onLogin,
}: {
  request: Request;
  revision: unknown;
  onPlay: () => void;
  onLogin: () => void;
}) {
  const [page, setPage] = useState<BookPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const generation = useRef(0);

  useEffect(() => {
    const current = ++generation.current;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setMore(false);
    request("/api/quote-book", { signal: controller.signal })
      .then((data) => {
        if (generation.current === current) setPage(data as BookPage);
      })
      .catch((error) => {
        if (generation.current === current)
          setError(
            error instanceof Error
              ? error.message
              : "Could not load your quote book.",
          );
      })
      .finally(() => {
        if (generation.current === current) setLoading(false);
      });
    return () => {
      generation.current++;
      controller.abort();
    };
  }, [request, revision, retry]);

  async function loadMore() {
    if (!page?.nextCursor || more) return;
    const current = generation.current;
    setMore(true);
    setError("");
    try {
      const next = (await request(
        "/api/quote-book?before=" + encodeURIComponent(page.nextCursor),
      )) as BookPage;
      if (generation.current === current)
        setPage((previous) =>
          previous
            ? { ...next, entries: [...previous.entries, ...next.entries] }
            : next,
        );
    } catch (error) {
      if (generation.current === current)
        setError(
          error instanceof Error
            ? error.message
            : "Could not load more quotes.",
        );
    } finally {
      if (generation.current === current) setMore(false);
    }
  }

  return (
    <section className="quote-book-view" aria-labelledby="quote-book-title">
      <div className="book-heading">
        <div>
          <h1 id="quote-book-title">Quote Book.</h1>
          <p>A few words worth keeping.</p>
        </div>
        <BookOpen size={23} strokeWidth={1.4} aria-hidden="true" />
      </div>
      {loading ? (
        <div className="book-loading" role="status">
          <LoaderCircle className="spin" size={22} />
          <span>Opening your quote book…</span>
        </div>
      ) : (
        <>
          {page && (
            <>
              <div className="book-summary">
                <span>
                  <strong>{page.summary.played}</strong>{" "}
                  {page.summary.played === 1 ? "quote" : "quotes"} played
                </span>
                <span>
                  <strong>{page.summary.solved}</strong> solved
                </span>
                <span>
                  <strong>{page.summary.points}</strong> total points
                </span>
              </div>
              {!page.registered && (
                <p className="book-guest">
                  Your guest history is saved on this device.{" "}
                  <button className="text-button" onClick={onLogin}>
                    Log in to keep it across devices.
                  </button>
                </p>
              )}
              <div className="book-entries">
                {page.entries.map((entry) => (
                  <QuoteBookRow key={entry.day} entry={entry} />
                ))}
              </div>
              {!page.entries.length && !error && (
                <div className="book-empty">
                  <BookOpen size={34} strokeWidth={1.2} />
                  <h2>A blank page, for now.</h2>
                  <p>Daily quotes will appear here as their dates arrive.</p>
                  <button className="primary-button" onClick={onPlay}>
                    Quote
                  </button>
                </div>
              )}
              {page.nextCursor && (
                <button
                  className="secondary-button book-more"
                  disabled={more}
                  onClick={() => void loadMore()}
                >
                  {more && <LoaderCircle size={15} className="spin" />}{" "}
                  {more ? "Opening more pages…" : "Older quotes"}
                </button>
              )}
            </>
          )}
        </>
      )}
      {error && (
        <div className="book-error" role="alert">
          <span>{error}</span>
          <button
            className="text-button"
            onClick={() =>
              page?.nextCursor
                ? void loadMore()
                : setRetry((value) => value + 1)
            }
          >
            Try again
          </button>
        </div>
      )}
    </section>
  );
}

export function QuoteBookRow({ entry }: { entry: BookEntry }) {
  return (
    <Link
      className="book-row"
      href={`/quote-book/${entry.day}`}
      prefetch={false}
    >
      <span>
        {entry.quote ? `“${entry.quote}.”` : "Today’s quote — play to reveal"}
      </span>
      <time dateTime={entry.day}>{formatDay(entry.day)}</time>
    </Link>
  );
}

export function QuoteBookEntry({
  entry,
  onPlay,
}: {
  entry: BookEntry;
  onPlay: () => void;
}) {
  const label = {
    won: "Solved",
    lost: "Unsolved",
    unfinished: "Unfinished",
    playing: "In progress",
    unplayed: "Not played",
  }[entry.status];
  return (
    <article className="book-entry">
      <div className="book-entry-top">
        <time dateTime={entry.day}>{formatDay(entry.day)}</time>
        <div className="book-entry-score">
          <span className={"book-status " + entry.status}>{label}</span>
          {entry.points !== null && (
            <span>
              {entry.points} {entry.points === 1 ? "point" : "points"}
            </span>
          )}
        </div>
      </div>
      {entry.quote ? (
        <blockquote>“{entry.quote}.”</blockquote>
      ) : (
        <p className="book-unrevealed">
          Today’s words are still yours to find.
        </p>
      )}
      <p className="book-attribution">
        — {entry.author}
        <span>{entry.date}</span>
      </p>
      <div className="book-entry-meta">
        <span>
          {entry.used} {entry.used === 1 ? "chance" : "chances"} used
          {entry.hinted ? " · hint used" : ""}
        </span>
        {entry.source && (
          <a href={entry.source} target="_blank" rel="noreferrer">
            Source
          </a>
        )}
        {(entry.status === "playing" ||
          (entry.status === "unplayed" && !entry.quote)) && (
          <button className="text-button" onClick={onPlay}>
            {entry.status === "playing" ? "Continue quote" : "Play quote"}
          </button>
        )}
      </div>
      {(entry.attempts.length > 0 || entry.hint) && (
        <details className="book-guesses">
          <summary>
            Your guesses <span>{entry.attempts.length}</span>
            <ChevronDown size={14} />
          </summary>
          {entry.hint && <p className="book-saved-hint">Hint: {entry.hint}</p>}
          {entry.attempts.map((attempt, index) => (
            <div className="history-row" key={index}>
              <span aria-label={`Guess ${index + 1}`}>
                {String(index + 1).padStart(2, "0")}
              </span>
              <div>
                {attempt.words.map((word, i) => (
                  <span
                    key={i}
                    className={
                      attempt.scores[i] === 1
                        ? "exact"
                        : attempt.scores[i] >= 0.65
                          ? "close"
                          : attempt.scores[i] > 0
                            ? "warm"
                            : "cold"
                    }
                    aria-label={`${word}: ${attempt.scores[i] === 1 ? "correct" : attempt.scores[i] >= 0.65 ? "close" : attempt.scores[i] > 0 ? "warm" : "far off"}`}
                  >
                    {word}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </details>
      )}
    </article>
  );
}
