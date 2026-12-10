import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DailyGame, type Puzzle } from "../src/components/daily-game";
import { emptyProgress, type Progress } from "../src/lib/game";
import { createWordBank } from "../src/lib/word-bank";

function render(progress: Progress) {
  const puzzle: Puzzle = {
    day: "2026-12-10",
    number: 10,
    author: "Example",
    date: "1900",
    wordCount: 2,
    hint: "A paid hint remains visible.",
    answer: null,
    source: null,
    local: true,
    wordBank: createWordBank(["one", "two"], "2026-12-10"),
    progress,
  };
  return renderToStaticMarkup(
    createElement(DailyGame, {
      puzzle,
      busy: false,
      onAction: async () => {},
      onShare: async () => {},
      copied: false,
      onLeaderboard: () => {},
      percentile: null,
    }),
  );
}

test("hint content is hidden before the player pays a chance", () => {
  const markup = render(emptyProgress());
  assert.ok(!markup.includes("A paid hint remains visible."));
  assert.ok(markup.includes("Get hint"));
});
test("saved purchased hint is visible immediately after remount or refresh", () => {
  const markup = render({ ...emptyProgress(), used: 1, hinted: true });
  assert.ok(markup.includes("A paid hint remains visible."));
  assert.ok(!markup.includes("Get hint"));
  assert.ok(markup.includes("4"));
});
test("hint disappears after either winning or exhausting the chances", () => {
  for (const status of ["won", "lost"] as const) {
    const markup = render({
      ...emptyProgress(),
      used: 5,
      hinted: true,
      status,
      points: status === "won" ? 5 : 6,
    });
    assert.ok(!markup.includes("A paid hint remains visible."));
    assert.ok(!markup.includes("Get hint"));
  }
});
