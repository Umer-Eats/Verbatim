"use client";

import { useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { Check, Copy, Lightbulb, LoaderCircle } from "lucide-react";
import { normalize, type Progress } from "@/lib/game";
import { placeTile, restorePlacements, type WordTile } from "@/lib/word-bank";

export type Puzzle = {
  day: string;
  number: number;
  author: string;
  date: string;
  wordCount: number;
  hint: string | null;
  answer: string | null;
  source: string | null;
  progress: Progress;
  local: boolean;
  wordBank: WordTile[];
};

export function DailyGame({
  puzzle,
  busy,
  onAction,
  onShare,
  copied,
  onLeaderboard,
  percentile,
}: {
  puzzle: Puzzle;
  busy: boolean;
  onAction: (type: "hint" | "submit", words?: string[]) => Promise<void>;
  onShare: () => Promise<void>;
  copied: boolean;
  onLeaderboard: () => void;
  percentile: number | null;
}) {
  const [placements, setPlacements] = useState(() =>
    restorePlacements(
      puzzle.progress.attempts.at(-1)?.words || [],
      puzzle.wordBank,
      puzzle.wordCount,
    ),
  );
  const [selected, setSelected] = useState<string | null>(null);
  const [dragged, setDragged] = useState<string | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [ghost, setGhost] = useState<{ x: number; y: number } | null>(null);
  const pointer = useRef<{
    id: string;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);
  const ignoreClick = useRef(false);
  const progress = puzzle.progress;
  const finished = progress.status !== "playing";
  const last = progress.attempts.at(-1);
  const locked = busy || finished;
  const words = placements.map(
    (id) => puzzle.wordBank.find((tile) => tile.id === id)?.word || "",
  );
  const tileById = (id: string) =>
    puzzle.wordBank.find((tile) => tile.id === id);
  // Words that scored red (0) in any attempt are not in the quote at all.
  const ruledOut = new Set(
    progress.attempts.flatMap((attempt) =>
      attempt.words
        .filter((_, index) => attempt.scores[index] === 0)
        .map(normalize),
    ),
  );

  function move(id: string, index: number) {
    if (locked || !tileById(id)) return;
    setPlacements((current) => placeTile(current, id, index));
    setSelected(null);
    setOver(null);
  }
  function remove(id: string) {
    if (locked) return;
    setPlacements((current) =>
      current.map((value) => (value === id ? null : value)),
    );
    setSelected(null);
  }
  function pointerStart(event: PointerEvent<HTMLButtonElement>, id: string) {
    if (locked || event.button !== 0) return;
    ignoreClick.current = false;
    pointer.current = { id, x: event.clientX, y: event.clientY, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function dragEnd() {
    pointer.current = null;
    setDragged(null);
    setOver(null);
    setGhost(null);
  }
  function pointerMove(event: PointerEvent<HTMLButtonElement>) {
    const current = pointer.current;
    if (!current || locked) return;
    if (
      !current.moved &&
      Math.hypot(event.clientX - current.x, event.clientY - current.y) < 6
    )
      return;
    current.moved = true;
    setDragged(current.id);
    setSelected(null);
    setGhost({ x: event.clientX, y: event.clientY });
    const slot = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>("[data-slot-index]");
    setOver(slot ? Number(slot.dataset.slotIndex) : null);
  }
  function pointerEnd(event: PointerEvent<HTMLButtonElement>) {
    const current = pointer.current;
    if (current?.moved) {
      ignoreClick.current = true;
      const target = document.elementFromPoint(event.clientX, event.clientY);
      const slot = target?.closest<HTMLElement>("[data-slot-index]");
      if (slot) move(current.id, Number(slot.dataset.slotIndex));
      else if (target?.closest("[data-word-bank]")) remove(current.id);
    }
    dragEnd();
  }

  return (
    <section className="plain-game" aria-label="Daily quote game">
      <div className="plain-hint">
        {!finished && progress.hinted && puzzle.hint ? (
          <p className="plain-hint-text">
            <Lightbulb size={15} />
            <span>{puzzle.hint}</span>
          </p>
        ) : (
          !finished && (
            <button
              className="hint-button"
              disabled={busy}
              onClick={() => {
                if (!progress.hinted) void onAction("hint");
              }}
            >
              <Lightbulb size={15} />
              <span>Get hint</span>
              <span className="hint-cost">−1 chance</span>
            </button>
          )
        )}
      </div>

      <div className="plain-quote-area">
        <div className="plain-quote">
          <span className="plain-quote-mark" aria-hidden="true">
            “
          </span>
          <div
            className="quote-slots"
            role="group"
            aria-label="Arrange the quote"
          >
            {placements.map((id, index) => {
              const word = words[index];
              const score =
                last && normalize(last.words[index]) === normalize(word) && word
                  ? last.scores[index]
                  : null;
              const grade =
                score === null
                  ? ""
                  : score === 1
                    ? "exact"
                    : score >= 0.65
                      ? "close"
                      : score > 0
                        ? "warm"
                        : "cold";
              const feedback =
                score === null
                  ? ""
                  : score === 1
                    ? ", correct"
                    : score >= 0.65
                      ? ", close"
                      : score > 0
                        ? ", warm"
                        : ", far off";
              return (
                <button
                  type="button"
                  key={index}
                  className={`quote-drop-slot ${word ? "occupied" : "empty"} ${grade} ${over === index ? "drop-over" : ""} ${selected && id === selected ? "tile-selected" : ""}`}
                  aria-label={`Word ${index + 1}: ${word || "empty"}${feedback}`}
                  disabled={locked}
                  data-slot-index={index}
                  onPointerDown={(event) => id && pointerStart(event, id)}
                  onPointerMove={pointerMove}
                  onPointerUp={pointerEnd}
                  onPointerCancel={dragEnd}
                  onClick={() => {
                    if (ignoreClick.current) {
                      ignoreClick.current = false;
                      return;
                    }
                    if (selected) {
                      if (selected === id) remove(selected);
                      else move(selected, index);
                    } else if (id) setSelected(id);
                  }}
                  onKeyDown={(event) => {
                    if (
                      id &&
                      (event.key === "Backspace" || event.key === "Delete")
                    ) {
                      event.preventDefault();
                      remove(id);
                    }
                  }}
                  style={{ "--slot-delay": `${index * 35}ms` } as CSSProperties}
                >
                  {word || (
                    <span className="sr-only">Empty space {index + 1}</span>
                  )}
                </button>
              );
            })}
          </div>
          <span className="plain-quote-mark closing" aria-hidden="true">
            ”
          </span>
        </div>
        <div className="plain-attribution">
          — {puzzle.author}
          <span>{puzzle.date}</span>
        </div>
      </div>

      {!finished ? (
        <div
          className={`scattered-bank ${dragged ? "is-dragging" : ""}`}
          role="group"
          aria-label="Word choices. Drag a word to a space, or select a word then select a space. Drop a placed word here to return it."
          data-word-bank
        >
          {puzzle.wordBank.map((tile, index) => {
            const placed = placements.includes(tile.id);
            const wrong = ruledOut.has(normalize(tile.word));
            return (
              <div
                className="scatter-position"
                key={tile.id}
                style={
                  {
                    "--scatter-y": `${[5, 30, -6, 20, 0, 35, 23, -9, 28, 3, 18, -3][index % 12]}px`,
                    "--scatter-angle": `${[-4, 3, -2, 5, -3, 2, 4, -4, 2, -2, 3, -3][index % 12]}deg`,
                  } as CSSProperties
                }
              >
                {!placed && (
                  <button
                    type="button"
                    className={`bank-word ${wrong ? "ruled-out" : ""} ${selected === tile.id ? "tile-selected" : ""} ${dragged === tile.id ? "being-dragged" : ""}`}
                    disabled={locked}
                    aria-label={`Choose ${tile.word}${wrong ? ", not in the quote" : ""}`}
                    aria-pressed={selected === tile.id}
                    onClick={() => {
                      if (ignoreClick.current) {
                        ignoreClick.current = false;
                        return;
                      }
                      setSelected((current) =>
                        current === tile.id ? null : tile.id,
                      );
                    }}
                    onPointerDown={(event) => pointerStart(event, tile.id)}
                    onPointerMove={pointerMove}
                    onPointerUp={pointerEnd}
                    onPointerCancel={dragEnd}
                  >
                    {tile.word}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="plain-result" role="status">
          <p>
            {progress.status === "won" ? "Verbatim." : `“${puzzle.answer}.”`}{" "}
            <span>{progress.points} Verbatim points</span>
          </p>
          <div className="plain-result-links">
            <button className="text-button" onClick={() => void onShare()}>
              {copied ? <Check size={14} /> : <Copy size={14} />}{" "}
              {copied ? "Copied" : "Share result"}
            </button>
            <a href={puzzle.source || "#"} target="_blank" rel="noreferrer">
              Source
            </a>
            <button className="text-button" onClick={onLeaderboard}>
              Leaderboard
            </button>
          </div>
          {percentile !== null && (
            <p className="plain-percentile">
              Better than {percentile}% of today’s completed results
            </p>
          )}
        </div>
      )}

      {ghost && dragged && (
        <div
          className="drag-word-ghost"
          aria-hidden="true"
          style={{ left: ghost.x + 12, top: ghost.y + 12 }}
        >
          {tileById(dragged)?.word}
        </div>
      )}
      <div className="plain-bottom">
        <div className="plain-instruction" aria-live="polite">
          {finished
            ? ""
            : selected
              ? `“${tileById(selected)?.word}” selected. Choose a space${placements.includes(selected) ? ", or tap it again to return it" : ""}.`
              : last
                ? `${last.scores.filter((score) => score === 1).length} of ${puzzle.wordCount} words exactly right. Rearrange and try again.`
                : "Drag words into place, or tap a word and then a space."}
        </div>
        <div className="plain-controls">
          <div className="attempts">
            <div className="chance-dots" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((index) => (
                <span
                  key={index}
                  className={index < progress.used ? "spent" : ""}
                />
              ))}
            </div>
            <span className="chance-count">
              <span className="wide-count">
                {5 - progress.used} of 5 chances left
              </span>
              <span className="compact-count">{5 - progress.used} left</span>
            </span>
          </div>
          {!finished && (
            <button
              className="primary-button plain-submit"
              disabled={busy || words.some((word) => !word)}
              onClick={() => {
                setSelected(null);
                void onAction("submit", words);
              }}
            >
              {busy && <LoaderCircle size={16} className="spin" />}Verbatim
            </button>
          )}
          <div className="plain-control-spacer" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
