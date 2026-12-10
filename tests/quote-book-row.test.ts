import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QuoteBookRow } from "../src/components/quote-book";
import type { BookEntry } from "../src/lib/quote-book";

test("archive rows link to a playable day and show only date and points", () => {
  const entry: BookEntry = {
    day: "2026-11-01",
    quote: "Words worth keeping",
    author: "Hidden author",
    date: "1900",
    source: "https://example.com",
    hint: "Hidden hint",
    status: "won",
    used: 2,
    points: 2,
    hinted: true,
    attempts: [],
  };
  const markup = renderToStaticMarkup(createElement(QuoteBookRow, { entry }));
  assert.ok(markup.includes('href="/quote-book/2026-11-01"'));
  assert.ok(markup.includes("2 points"));
  assert.ok(markup.includes("November 1, 2026"));
  for (const hidden of [
    "Hidden author",
    "Hidden hint",
    "example.com",
    "Words worth keeping",
    "Solved",
  ])
    assert.ok(!markup.includes(hidden));
});

test("unplayed rows show no invented points or answer", () => {
  const markup = renderToStaticMarkup(
    createElement(QuoteBookRow, {
      entry: {
        day: "2026-11-01",
        quote: null,
        author: "Hidden",
        date: "1900",
        source: null,
        hint: null,
        status: "unplayed",
        used: 0,
        points: null,
        hinted: false,
        attempts: [],
      },
    }),
  );
  assert.ok(markup.includes("— points"));
  assert.ok(!markup.includes("0 points"));
  assert.ok(!markup.includes("Today’s quote"));
});
