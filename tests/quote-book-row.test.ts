import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QuoteBookRow } from "../src/components/quote-book";
import type { BookEntry } from "../src/lib/quote-book";

test("archive rows link to a separate page and show only quote and date", () => {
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
  assert.ok(markup.includes("Words worth keeping"));
  assert.ok(markup.includes("November 1, 2026"));
  for (const hidden of [
    "Hidden author",
    "Hidden hint",
    "example.com",
    "points",
    "Solved",
  ])
    assert.ok(!markup.includes(hidden));
});
