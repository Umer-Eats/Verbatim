import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createWordBank,
  restorePlacements,
  placeTile,
} from "../src/lib/word-bank";

test("daily bank preserves repeated answer words and includes distractors", () => {
  const answer = ["I", "think", "therefore", "I", "am"];
  const bank = createWordBank(answer, "2026-12-10");
  assert.equal(bank.filter((tile) => tile.word === "I").length, 2);
  assert.equal(bank.length, answer.length + 6);
  assert.equal(new Set(bank.map((tile) => tile.id)).size, bank.length);
  assert.deepEqual(bank, createWordBank(answer, "2026-12-10"));
  assert.notDeepEqual(
    bank.map((tile) => tile.word),
    [...answer, "time", "never", "every", "dream", "life", "always"],
  );
});
test("restoring a submission uses separate tiles for repeated words", () => {
  const bank = createWordBank(["I", "am", "I"], "2026-12-10");
  const restored = restorePlacements(["i", "am", "I"], bank, 3);
  assert.equal(restored.filter(Boolean).length, 3);
  assert.equal(new Set(restored).size, 3);
});
test("moving between slots swaps occupied words without duplicating tiles", () => {
  assert.deepEqual(placeTile(["a", "b", null], "a", 1), ["b", "a", null]);
  assert.deepEqual(placeTile(["a", "b", null], "a", 2), [null, "b", "a"]);
});
test("placing a bank word returns the replaced tile to the bank", () => {
  assert.deepEqual(placeTile(["a", "b", null], "c", 1), ["a", "c", null]);
  assert.deepEqual(placeTile(["a", null], "a", -1), ["a", null]);
});
