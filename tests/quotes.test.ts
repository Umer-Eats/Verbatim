import { test } from "node:test";
import assert from "node:assert/strict";
import {
  quotes,
  scheduledQuotes,
  collectionStart,
  collectionEnd,
  dailyQuote,
} from "../src/lib/quote-collection";
import { createWordBank } from "../src/lib/word-bank";

test("92 distinct sourced quotes cover November 1 through January 31 without gaps", () => {
  assert.equal(quotes.length, 92);
  assert.equal(new Set(quotes.map((quote) => quote.text)).size, 92);
  assert.equal(scheduledQuotes[0].day, collectionStart);
  assert.equal(scheduledQuotes.at(-1)!.day, collectionEnd);
  for (const [index, { day, quote }] of scheduledQuotes.entries()) {
    assert.equal(
      Date.parse(day),
      Date.parse(collectionStart) + index * 86400000,
    );
    assert.equal(dailyQuote(day), quote);
    assert.ok(quote.author && quote.date && quote.hint);
    assert.equal(new URL(quote.source).protocol, "https:");
    if (index)
      assert.notEqual(quote.author, scheduledQuotes[index - 1].quote.author);
    const words = quote.text.split(" ");
    const bank = createWordBank(words, day).map((tile) => tile.word);
    for (const word of words) {
      const slot = bank.indexOf(word);
      assert.ok(slot >= 0, `${day}: missing ${word}`);
      bank.splice(slot, 1);
    }
  }
});
