"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onIdTokenChanged, type User } from "firebase/auth";
import { auth, firebaseConfigured } from "@/lib/firebase";
import { readApiResponse } from "@/lib/api-response";
import { DailyGame, type Puzzle } from "./daily-game";
import { formatDay } from "./quote-book";

export function QuoteDetail({ day }: { day: string }) {
  const router = useRouter();
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [retry, setRetry] = useState(0);
  const userRef = useRef<User | null>(null);
  const generation = useRef(0);
  const submitting = useRef(false);
  const endpoint = "/api/game?day=" + encodeURIComponent(day);

  async function request(options: RequestInit = {}) {
    const token = await userRef.current?.getIdToken();
    return readApiResponse(
      await fetch(endpoint, {
        ...options,
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
      }),
    );
  }

  useEffect(() => {
    const controller = new AbortController();
    async function load(user: User | null) {
      const current = ++generation.current;
      userRef.current = user;
      setPuzzle(null);
      setError("");
      setCopied(false);
      try {
        const token = await user?.getIdToken();
        const response = await fetch(endpoint, {
          signal: controller.signal,
          cache: "no-store",
          headers: token ? { Authorization: "Bearer " + token } : {},
        });
        const data = await readApiResponse(response);
        if (!controller.signal.aborted && current === generation.current)
          setPuzzle(data);
      } catch (err) {
        if (!controller.signal.aborted && current === generation.current)
          setError(
            err instanceof Error ? err.message : "Could not load this quote.",
          );
      }
    }
    const unsubscribe = firebaseConfigured
      ? onIdTokenChanged(auth(), (user) => void load(user))
      : undefined;
    if (!firebaseConfigured) void load(null);
    return () => {
      generation.current++;
      controller.abort();
      unsubscribe?.();
    };
  }, [endpoint, retry]);

  async function playAction(type: "hint" | "submit", words?: string[]) {
    if (!puzzle || submitting.current) return;
    const current = generation.current;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const data = await request({
        method: "POST",
        body: JSON.stringify({
          type,
          words,
          day,
          expectedUsed: puzzle.progress.used,
        }),
      });
      if (current === generation.current) setPuzzle(data);
    } catch (err) {
      if (current === generation.current)
        setError(
          err instanceof Error ? err.message : "Could not save your guess.",
        );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function share() {
    if (!puzzle) return;
    try {
      await navigator.clipboard.writeText(
        "Verbatim #" +
          puzzle.number +
          " · " +
          formatDay(day) +
          "\n" +
          puzzle.progress.points +
          " points\n" +
          window.location.href,
      );
      setCopied(true);
    } catch {
      setError("Clipboard is unavailable in this browser.");
    }
  }

  return (
    <div className="site-shell game-active archive-game">
      <header className="site-header">
        <Link className="book-back" href="/?view=quote-book">
          ← Quote Book
        </Link>
        <time dateTime={day}>{formatDay(day)}</time>
      </header>
      <main>
        {error && (
          <div className="book-error" role="alert">
            <span>{error}</span>
            <button
              className="text-button"
              onClick={() => setRetry((value) => value + 1)}
            >
              Refresh quote
            </button>
          </div>
        )}
        {puzzle ? (
          <DailyGame
            key={day + ":" + retry + ":" + generation.current}
            puzzle={puzzle}
            busy={busy}
            onAction={playAction}
            onShare={share}
            copied={copied}
            onLeaderboard={() => router.push("/?view=leaderboard")}
            percentile={null}
          />
        ) : (
          !error && (
            <p className="book-loading" role="status">
              Opening this day’s quote…
            </p>
          )
        )}
      </main>
    </div>
  );
}
