import { test } from "node:test";
import assert from "node:assert/strict";
import {
  advance,
  emptyProgress,
  normalize,
  scoreWords,
  percentile,
  dayKey,
} from "../src/lib/game";
const answer = ["I", "think", "therefore", "I", "am"];
test("correct wording ignores case and punctuation", () => {
  const result = advance(emptyProgress(), "submit", answer, [
    "i",
    "THINK,",
    "therefore",
    "I",
    "am.",
  ]);
  assert.equal(result.status, "won");
  assert.equal(result.points, 1);
});
test("a hint costs a chance and cannot be repeated", () => {
  const hinted = advance(emptyProgress(), "hint", answer);
  assert.equal(hinted.used, 1);
  assert.equal(hinted.hinted, true);
  assert.throws(() => advance(hinted, "hint", answer));
  assert.equal(advance(hinted, "submit", answer, answer).points, 2);
});
test("five wrong submissions end the game with six points", () => {
  let progress = emptyProgress();
  for (let i = 0; i < 5; i++)
    progress = advance(progress, "submit", answer, Array(5).fill("wrong"));
  assert.equal(progress.status, "lost");
  assert.equal(progress.points, 6);
  assert.throws(() => advance(progress, "submit", answer, answer));
});
test("hint on last chance ends the puzzle", () => {
  let progress = emptyProgress();
  for (let i = 0; i < 4; i++)
    progress = advance(progress, "submit", answer, Array(5).fill("wrong"));
  assert.equal(advance(progress, "hint", answer).status, "lost");
});
test("incomplete and multiword inputs do not advance progress", () => {
  const progress = emptyProgress();
  for (const words of [
    [],
    ["I"],
    ["I", "think", "", "I", "am"],
    ["I", "think this", "therefore", "I", "am"],
    ["I", "think", "!!!", "I", "am"],
  ])
    assert.throws(() => advance(progress, "submit", answer, words));
  assert.equal(progress.used, 0);
});
test("partial similarity never counts as an exact word", () => {
  assert.equal(scoreWords(["thnik"], ["think"])[0] < 1, true);
  assert.equal(scoreWords(["nation"], ["country"])[0], 0.62);
  assert.equal(scoreWords(["earth"], ["world’s"])[0], 0.62);
  assert.equal(scoreWords(["am", "I"], ["I", "am"])[0], 0.72);
  assert.equal(scoreWords(["zebra"], ["think"])[0], 0);
  assert.equal(normalize("world’s"), "worlds");
});
test("percentiles count strictly worse results and handle ties", () => {
  assert.equal(percentile(2, [1, 2, 3, 2, 1, 1]), 70);
  assert.equal(percentile(6, [1, 2, 3, 2, 1, 1]), 0);
  assert.equal(percentile(1, [0, 0, 0, 0, 0, 0]), null);
});
test("daily boundary uses UTC regardless of client timezone", () => {
  assert.equal(dayKey(new Date("2026-12-09T23:59:59Z")), "2026-12-09");
  assert.equal(dayKey(new Date("2026-12-10T00:00:00Z")), "2026-12-10");
});
