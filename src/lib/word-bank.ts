import { normalize } from "./game";

export type WordTile = { id: string; word: string };
export type Placements = (string | null)[];

function hash(value: string) {
  let result = 2166136261;
  for (const character of value)
    result = Math.imul(result ^ character.charCodeAt(0), 16777619);
  return result >>> 0;
}

// A shared daily bank contains every occurrence of every answer word plus
// distractors. IDs are assigned AFTER shuffling, so they reveal no answer order.
export function createWordBank(answer: string[], day: string): WordTile[] {
  const extras = [
    "time",
    "never",
    "every",
    "dream",
    "life",
    "always",
    "nothing",
    "become",
    "only",
    "another",
    "mind",
    "still",
  ];
  const distractors = extras
    .filter(
      (word) => !answer.some((target) => normalize(target) === normalize(word)),
    )
    .slice(0, 6);
  return [...answer, ...distractors]
    .map((word, index) => ({ word, order: hash(`${day}:${index}:${word}`) }))
    .sort((a, b) => a.order - b.order)
    .map(({ word }, index) => ({ id: `tile-${index}`, word }));
}

export function restorePlacements(
  words: string[],
  bank: WordTile[],
  count: number,
): Placements {
  const used = new Set<string>();
  return Array.from({ length: count }, (_, i) => {
    const tile = bank.find(
      (tile) =>
        !used.has(tile.id) &&
        normalize(tile.word) === normalize(words[i] || ""),
    );
    if (!tile) return null;
    used.add(tile.id);
    return tile.id;
  });
}

export function placeTile(
  current: Placements,
  tile: string,
  target: number,
): Placements {
  if (target < 0 || target >= current.length) return current;
  const next = [...current];
  const previous = next.indexOf(tile);
  if (previous === target) return current;
  if (previous !== -1) next[previous] = next[target];
  next[target] = tile;
  return next;
}
