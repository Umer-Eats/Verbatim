export type Attempt = { words: string[]; scores: number[] };
export type Progress = {
  used: number;
  hinted: boolean;
  status: "playing" | "won" | "lost";
  attempts: Attempt[];
  points: number | null;
};
export const emptyProgress = (): Progress => ({
  used: 0,
  hinted: false,
  status: "playing",
  attempts: [],
  points: null,
});
export function normalize(word: string) {
  return word
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9]/g, "");
}
function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(
        next[j - 1] + 1,
        row[j] + 1,
        row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    row = next;
  }
  return row[b.length];
}
const synonyms = [
  ["fear", "dread", "terror"],
  ["life", "living", "existence"],
  ["world", "earth", "globe"],
  ["great", "grand", "excellent"],
  ["happy", "joyful", "glad"],
  ["think", "consider", "reflect"],
  ["country", "nation", "homeland"],
  ["people", "persons", "humans"],
  ["nothing", "none"],
  ["change", "transform", "alter"],
  ["wisdom", "knowledge", "understanding"],
];
export function scoreWords(words: string[], answer: string[]) {
  const target = answer.map(normalize);
  // Possessives retain their spelling for exactness, but share a synonym family
  // with the base word (e.g. earth is still related to world's).
  const semantic = (word: string) => normalize(word.replace(/['’]s$/i, ""));
  return words.map((word, i) => {
    const value = normalize(word),
      correct = target[i];
    if (value === correct) return 1;
    if (!value) return 0;
    if (target.includes(value)) return 0.72;
    if (
      synonyms.some(
        (group) =>
          group.includes(semantic(word)) && group.includes(semantic(answer[i])),
      )
    )
      return 0.62;
    const similarity =
      1 - distance(value, correct) / Math.max(value.length, correct.length);
    return similarity >= 0.5 ? Math.min(0.85, similarity * 0.9) : 0;
  });
}
export function advance(
  progress: Progress,
  action: "hint" | "submit",
  answer: string[],
  words?: string[],
): Progress {
  if (progress.status !== "playing")
    throw new Error("Today’s puzzle is already complete.");
  if (action === "hint" && progress.hinted)
    throw new Error("You have already revealed the hint.");
  if (
    action === "submit" &&
    (!words ||
      words.length !== answer.length ||
      words.some((w) => !normalize(w) || w.length > 40 || /\s/.test(w)))
  )
    throw new Error("Add one word to every space before submitting.");
  const used = progress.used + 1;
  const scores = action === "submit" ? scoreWords(words!, answer) : null;
  const won = scores?.every((s) => s === 1) ?? false;
  const status = won ? "won" : used >= 5 ? "lost" : "playing";
  return {
    used,
    hinted: progress.hinted || action === "hint",
    status,
    points: won ? used : status === "lost" ? 6 : null,
    attempts: scores
      ? [...progress.attempts, { words: words!, scores }]
      : progress.attempts,
  };
}
export function dayKey(now = new Date()) {
  return now.toISOString().slice(0, 10);
}
export function percentile(points: number, distribution: number[]) {
  const total = distribution.reduce((a, b) => a + b, 0);
  return total
    ? Math.round(
        (distribution.slice(points).reduce((a, b) => a + b, 0) / total) * 100,
      )
    : null;
}
