"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onIdTokenChanged, type User } from "firebase/auth";
import { auth, firebaseConfigured } from "@/lib/firebase";
import type { BookEntry, BookPage } from "@/lib/quote-book";
import { formatDay, QuoteBookEntry } from "./quote-book";

export function QuoteDetail({ day }: { day: string }) {
  const router = useRouter();
  const [entry, setEntry] = useState<BookEntry | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let generation = 0;
    async function load(user: User | null) {
      const current = ++generation;
      setEntry(null);
      setError("");
      try {
        const token = await user?.getIdToken();
        const response = await fetch(
          `/api/quote-book?day=${encodeURIComponent(day)}`,
          {
            signal: controller.signal,
            cache: "no-store",
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          },
        );
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.error || "Could not load this quote.");
        if (!controller.signal.aborted && current === generation)
          setEntry((data as BookPage).entries[0]);
      } catch (err) {
        if (!controller.signal.aborted && current === generation)
          setError(
            err instanceof Error ? err.message : "Could not load this quote.",
          );
      }
    }
    const unsubscribe = firebaseConfigured
      ? onIdTokenChanged(auth(), (user) => void load(user))
      : undefined;
    if (!firebaseConfigured) void load(null);
    const now = new Date();
    const midnight = Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() + 1,
    );
    const timer = setTimeout(
      () => setRetry((value) => value + 1),
      midnight - now.getTime() + 100,
    );
    return () => {
      controller.abort();
      unsubscribe?.();
      clearTimeout(timer);
    };
  }, [day, retry]);

  return (
    <main className="quote-book-view book-detail">
      <Link className="book-back" href="/?view=quote-book">
        ← Quote Book
      </Link>
      <div className="book-heading">
        <div>
          <h1>Words worth keeping.</h1>
          <p>{formatDay(day)}</p>
        </div>
      </div>
      {entry ? (
        <QuoteBookEntry
          entry={entry}
          onPlay={() => router.push("/?view=game")}
        />
      ) : error ? (
        <div className="book-error" role="alert">
          <span>{error}</span>
          <button
            className="text-button"
            onClick={() => setRetry((value) => value + 1)}
          >
            Try again
          </button>
        </div>
      ) : (
        <p className="book-loading" role="status">
          Opening this quote…
        </p>
      )}
    </main>
  );
}
