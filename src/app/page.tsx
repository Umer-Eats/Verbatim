"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import {
  ArrowUpRight,
  BarChart3,
  Check,
  ChevronDown,
  CircleHelp,
  Copy,
  Globe2,
  Lightbulb,
  LoaderCircle,
  LogIn,
  Moon,
  Quote,
  Sun,
  X,
} from "lucide-react";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onIdTokenChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { auth, firebaseConfigured } from "@/lib/firebase";
import { percentile, type Progress } from "@/lib/game";

type Puzzle = {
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
};
type Board = {
  distribution: number[];
  total: number;
  local: boolean;
  rows: {
    rank: number;
    name: string;
    points: number;
    played: number;
    solved: number;
    you: boolean;
  }[];
};
type Modal = "login" | "rules" | null;
const emptyBoard: Board = {
  distribution: [0, 0, 0, 0, 0, 0],
  total: 0,
  local: false,
  rows: [],
};

export default function Home() {
  const [view, setView] = useState<"home" | "game" | "leaderboard">("home");
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [words, setWords] = useState<string[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [theme, setTheme] = useState("light");
  const [modal, setModal] = useState<Modal>(null);
  const [board, setBoard] = useState<Board>(emptyBoard);
  const [boardLoading, setBoardLoading] = useState(false);
  const [period, setPeriod] = useState("all");
  const [countdown, setCountdown] = useState("");
  const [copied, setCopied] = useState(false);
  const [rotations, setRotations] = useState([-7, 3, -3, 5, -4, 3, -5, 7]);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const userRef = useRef<User | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  const request = useCallback(
    async (url: string, options: RequestInit = {}) => {
      const token = await userRef.current?.getIdToken();
      const response = await fetch(url, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
          ...options.headers,
        },
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.error || "Something went wrong. Please try again.",
        );
      return data;
    },
    [],
  );

  const loadGame = useCallback(async () => {
    setLoading(true);
    try {
      const data: Puzzle = await request("/api/game");
      setPuzzle(data);
      setWords(
        data.progress.attempts.at(-1)?.words || Array(data.wordCount).fill(""),
      );
      setError("");
    } catch (e) {
      setError(message(e));
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme || "light");
    setRotations(Array.from({ length: 8 }, () => Math.random() * 12 - 6));
    if (firebaseConfigured)
      return onIdTokenChanged(auth(), (next) => {
        userRef.current = next;
        setUser(next);
        void loadGame();
      });
    void loadGame();
  }, [loadGame]);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const next = Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate() + 1,
      );
      const seconds = Math.floor((next - now.getTime()) / 1000);
      setCountdown(
        [
          Math.floor(seconds / 3600),
          Math.floor(seconds / 60) % 60,
          seconds % 60,
        ]
          .map((n) => String(n).padStart(2, "0"))
          .join(":"),
      );
      if (puzzle && now.toISOString().slice(0, 10) !== puzzle.day)
        void loadGame();
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [puzzle, loadGame]);

  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);

  const loadBoard = useCallback(async () => {
    setBoardLoading(true);
    try {
      setBoard(await request("/api/leaderboard?period=" + period));
      setError("");
    } catch (e) {
      setError(message(e));
    } finally {
      setBoardLoading(false);
    }
  }, [request, period]);
  useEffect(() => {
    if (
      view === "leaderboard" ||
      (puzzle?.progress.status !== "playing" && puzzle)
    )
      void loadBoard();
  }, [view, loadBoard, puzzle]);

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("verbatim-theme", next);
    } catch {
      /* Theme still applies when storage is unavailable. */
    }
  }
  async function playAction(type: "hint" | "submit") {
    if (!puzzle || busy) return;
    setBusy(true);
    setError("");
    try {
      const data = await request("/api/game", {
        method: "POST",
        body: JSON.stringify({
          type,
          words,
          day: puzzle.day,
          expectedUsed: puzzle.progress.used,
        }),
      });
      setPuzzle(data);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  function changeWord(index: number, value: string) {
    const parts = value.trim().split(/\s+/);
    setWords((current) => {
      const next = [...current];
      parts.forEach((word, offset) => {
        if (index + offset < next.length)
          next[index + offset] = word.slice(0, 40);
      });
      if (!value.trim()) next[index] = "";
      return next;
    });
    if (parts.length > 1)
      inputs.current[Math.min(index + parts.length, words.length - 1)]?.focus();
  }
  function start() {
    setView("game");
    setError("");
    setTimeout(() => inputs.current[0]?.focus(), 100);
  }
  async function share() {
    if (!puzzle) return;
    const blocks = puzzle.progress.attempts
      .map((a) =>
        a.scores
          .map((score) =>
            score === 1 ? "🟩" : score >= 0.65 ? "🟨" : score > 0 ? "🟧" : "🟥",
          )
          .join(""),
      )
      .join("\n");
    try {
      await navigator.clipboard.writeText(
        `Verbatim · ${puzzle.day}\n${puzzle.progress.status === "won" ? puzzle.progress.points : "X"}/5${puzzle.progress.hinted ? " · hint used" : ""}\n${blocks}\n${location.origin}`,
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setError("Clipboard is unavailable in this browser.");
    }
  }

  const progress = puzzle?.progress;
  const finished = !!progress && progress.status !== "playing";
  const last = progress?.attempts.at(-1);
  const dailyPercentile = progress?.points
    ? percentile(progress.points, board.distribution)
    : null;
  const date = puzzle
    ? new Date(puzzle.day + "T12:00:00Z").toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      })
    : "A little history. Every day.";

  return (
    <div className="site-shell">
      <header className="site-header">
        <button
          className="brand"
          onClick={() => {
            setView("home");
            setError("");
          }}
          aria-label="Verbatim home"
        >
          <span className="brand-mark">v.</span>
          <span>verbatim</span>
        </button>
        <nav aria-label="Main navigation">
          <button
            className={"nav-link " + (view !== "leaderboard" ? "active" : "")}
            onClick={() => {
              setView("home");
              setError("");
            }}
          >
            Verbatim
          </button>
          <button
            className={"nav-link " + (view === "leaderboard" ? "active" : "")}
            onClick={() => {
              setView("leaderboard");
              setError("");
            }}
          >
            Leaderboard
          </button>
        </nav>
        <div className="header-actions">
          <button
            className="icon-button theme-button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
          >
            {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
          </button>
          <span className="header-divider" />
          {user ? (
            <button
              className="login-button"
              onClick={() =>
                void signOut(auth()).catch((e) => setError(message(e)))
              }
              title="Click to sign out"
            >
              <span className="avatar">{(user.displayName || "W")[0]}</span>
              <span className="login-label">
                {user.displayName?.split(" ")[0] || "Sign out"}
              </span>
            </button>
          ) : (
            <button className="login-button" onClick={() => setModal("login")}>
              <LogIn size={16} />
              <span>Log in</span>
            </button>
          )}
        </div>
      </header>

      <main>
        {error && (
          <div className="error-banner" role="alert">
            <span>{error}</span>
            <button
              className="text-button"
              onClick={() => {
                if (view === "leaderboard") void loadBoard();
                else void loadGame();
              }}
            >
              Retry
            </button>
            <button
              className="icon-button"
              aria-label="Dismiss error"
              onClick={() => setError("")}
            >
              <X size={16} />
            </button>
          </div>
        )}

        {view === "home" && (
          <div className="home-view">
            <section className="hero" aria-labelledby="hero-title">
              <div className="eyebrow">
                <span className="tiny-square" /> A DAILY GAME OF FAMOUS WORDS
              </div>
              <h1
                className="falling-title"
                id="hero-title"
                aria-label="Verbatim"
              >
                {"verbatim".split("").map((letter, i) => (
                  <span
                    aria-hidden="true"
                    key={i}
                    style={
                      {
                        "--tilt": `${rotations[i]}deg`,
                        "--drop": `${14 - Math.pow(i - 3.5, 2) * 1.8}px`,
                        "--delay": `${i * 65}ms`,
                      } as CSSProperties
                    }
                  >
                    {letter}
                  </span>
                ))}
                <span className="title-period" aria-hidden="true">
                  .
                </span>
              </h1>
              <p className="hero-description">
                Some words stay with us.
                <br />
                Can you remember them{" "}
                <span className="underlined-word">exactly?</span>
              </p>
              <button
                className="primary-button play-button"
                disabled={loading || !puzzle}
                onClick={start}
              >
                {loading ? (
                  <LoaderCircle size={18} className="spin" />
                ) : (
                  <Quote size={18} fill="currentColor" />
                )}
                {finished
                  ? "View your quote"
                  : progress?.used
                    ? "Continue quote"
                    : "Quote"}
              </button>
              <div className="daily-caption">
                One quote. Five chances. A new perspective every day.
              </div>
              <button className="how-button" onClick={() => setModal("rules")}>
                <CircleHelp size={15} /> How to play
              </button>
              <div className="edition">
                <span className="edition-line" />
                <span>
                  NO. {String(puzzle?.number || 1).padStart(3, "0")}{" "}
                  <span className="edition-slash">/</span> {date}
                </span>
                <span className="edition-line" />
              </div>
            </section>
            <section className="how-grid" aria-label="The game in three steps">
              <article>
                <div className="step-heading">
                  <span className="step-number">01</span>
                  <span>Find the missing words</span>
                </div>
                <p>
                  A famous voice. An empty quote.
                  <br />
                  Fill in the words you think belong.
                </p>
                <div className="mini-quote" aria-hidden="true">
                  <span>“</span>
                  <i />
                  <i className="short" />
                  <i />
                  <span>”</span>
                </div>
              </article>
              <article>
                <div className="step-heading">
                  <span className="step-number">02</span>
                  <span>Follow the feeling</span>
                </div>
                <p>
                  Each guess brings a little clarity.
                  <br />
                  Warmer colors mean you’re closer.
                </p>
                <div className="color-guide">
                  <span className="color-swatch red" />
                  <span className="color-swatch orange" />
                  <span className="color-swatch yellow" />
                  <span className="color-swatch green" />
                  <span>Cold to verbatim</span>
                </div>
              </article>
              <article>
                <div className="step-heading">
                  <span className="step-number">03</span>
                  <span>Make every word count</span>
                </div>
                <p>
                  You have five chances. Need a hint?
                  <br />
                  Trade one chance for a little context.
                </p>
                <div className="mini-chances" aria-hidden="true">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <span key={i} className={i < 2 ? "filled" : ""} />
                  ))}
                  <span>Less is more.</span>
                </div>
              </article>
            </section>
          </div>
        )}

        {view === "game" && (
          <section className="game-view">
            <div className="section-kicker">
              <span>THE DAILY QUOTE</span>
              <span>
                NO. {String(puzzle?.number || 1).padStart(3, "0")}{" "}
                <span className="edition-slash">/</span> {date}
              </span>
            </div>
            <div className="game-heading">
              <div>
                <h1>
                  {finished
                    ? progress?.status === "won"
                      ? "Word for word."
                      : "A few words wiser."
                    : "Between the quotes."}
                </h1>
                <p>
                  {finished
                    ? "A little piece of history, remembered."
                    : "Find the words. Make them theirs."}
                </p>
              </div>
              <button
                className="icon-button"
                onClick={() => setModal("rules")}
                aria-label="Game rules"
              >
                <CircleHelp size={20} />
              </button>
            </div>
            {puzzle && (
              <>
                <div className="hint-area">
                  {puzzle.hint ? (
                    <div className="hint-reveal">
                      <Lightbulb size={17} />
                      <span>{puzzle.hint}</span>
                    </div>
                  ) : (
                    <button
                      className="hint-button"
                      disabled={busy || finished}
                      onClick={() => void playAction("hint")}
                    >
                      <Lightbulb size={16} />
                      <span>Get hint</span>
                      <span className="hint-cost">−1 chance</span>
                    </button>
                  )}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void playAction("submit");
                  }}
                >
                  <div className="quote-stage">
                    <span className="open-quote" aria-hidden="true">
                      “
                    </span>
                    <div className="word-inputs">
                      {words.map((word, i) => {
                        const score =
                          last && last.words[i] === word
                            ? last.scores[i]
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
                        return (
                          <div
                            className={"word-slot " + grade}
                            key={i}
                            style={
                              { "--word-delay": `${i * 40}ms` } as CSSProperties
                            }
                          >
                            <input
                              ref={(el) => {
                                inputs.current[i] = el;
                              }}
                              aria-label={`Word ${i + 1}${score !== null ? ", " + (score === 1 ? "correct" : score >= 0.65 ? "close" : score > 0 ? "warm" : "far from the answer") : ""}`}
                              value={word}
                              onChange={(e) => changeWord(i, e.target.value)}
                              disabled={busy || finished}
                              autoComplete="off"
                              autoCapitalize="none"
                              spellCheck={false}
                              maxLength={600}
                              onKeyDown={(e) => {
                                if (e.key === " " && word.trim()) {
                                  e.preventDefault();
                                  inputs.current[i + 1]?.focus();
                                }
                                if (e.key === "Backspace" && !word)
                                  inputs.current[i - 1]?.focus();
                              }}
                            />
                            <span className="word-index">
                              {String(i + 1).padStart(2, "0")}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    <span className="close-quote" aria-hidden="true">
                      ”
                    </span>
                  </div>
                  <div className="attribution">
                    — {puzzle.author}
                    <span>{puzzle.date}</span>
                  </div>
                  <div className="game-controls">
                    <div className="attempts">
                      <div className="chance-dots">
                        {[0, 1, 2, 3, 4].map((i) => (
                          <span
                            key={i}
                            className={i < (progress?.used || 0) ? "spent" : ""}
                          />
                        ))}
                      </div>
                      <span>{5 - (progress?.used || 0)} of 5 chances left</span>
                    </div>
                    {!finished && (
                      <button
                        className="primary-button submit-button"
                        type="submit"
                        disabled={busy || words.some((w) => !w.trim())}
                      >
                        {busy ? (
                          <LoaderCircle size={17} className="spin" />
                        ) : (
                          <Check size={17} />
                        )}{" "}
                        Verbatim
                      </button>
                    )}
                  </div>
                </form>
                {!last && !finished && (
                  <p className="input-tip">
                    Type a word in each space, or paste your whole guess. Press
                    space to move to the next word.
                  </p>
                )}
                {last && (
                  <div className="feedback-key">
                    <span>YOUR LAST GUESS</span>
                    <span>
                      <i className="red" /> Far off
                    </span>
                    <span>
                      <i className="orange" /> Warmer
                    </span>
                    <span>
                      <i className="yellow" /> Close
                    </span>
                    <span>
                      <i className="green" /> Exact
                    </span>
                  </div>
                )}
                {last && !finished && (
                  <p className="feedback-text" role="status">
                    {last.scores.filter((s) => s === 1).length} of{" "}
                    {puzzle.wordCount} words are exactly right. Keep following
                    the colors.
                  </p>
                )}
                {finished && (
                  <div className="result-panel" role="status">
                    <div className="result-top">
                      <div>
                        <span className="eyebrow">
                          {progress?.status === "won"
                            ? "THAT’S VERBATIM"
                            : "TODAY’S WORDS"}
                        </span>
                        <h2>
                          {progress?.points} <span>Verbatim points</span>
                        </h2>
                      </div>
                      <button
                        className="secondary-button"
                        onClick={() => void share()}
                      >
                        {copied ? <Check size={16} /> : <Copy size={16} />}{" "}
                        {copied ? "Copied" : "Share result"}
                      </button>
                    </div>
                    <blockquote>“{puzzle.answer}.”</blockquote>
                    <a
                      href={puzzle.source || "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="source-link"
                    >
                      Read the source <ArrowUpRight size={14} />
                    </a>
                    <div className="result-bottom">
                      <span>
                        {dailyPercentile !== null
                          ? `Better than ${dailyPercentile}% of today’s completed results`
                          : "Your daily result is recorded."}
                      </span>
                      <button
                        className="text-button"
                        onClick={() => setView("leaderboard")}
                      >
                        See leaderboard <BarChart3 size={15} />
                      </button>
                    </div>
                  </div>
                )}
                {progress && progress.attempts.length > 0 && (
                  <details className="guess-history">
                    <summary>
                      Previous submissions{" "}
                      <span>{progress.attempts.length}</span>
                      <ChevronDown size={15} />
                    </summary>
                    {progress.attempts.map((attempt, i) => (
                      <div className="history-row" key={i}>
                        <span>{String(i + 1).padStart(2, "0")}</span>
                        <div>
                          {attempt.words.map((word, j) => (
                            <span
                              key={j}
                              className={
                                attempt.scores[j] === 1
                                  ? "exact"
                                  : attempt.scores[j] >= 0.65
                                    ? "close"
                                    : attempt.scores[j] > 0
                                      ? "warm"
                                      : "cold"
                              }
                            >
                              {word}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </details>
                )}
              </>
            )}
          </section>
        )}

        {view === "leaderboard" && (
          <section className="leaderboard-view">
            <div className="section-kicker">
              <span>A LITTLE FRIENDLY COMPETITION</span>
              <Globe2 size={16} />
            </div>
            <div className="game-heading">
              <div>
                <h1>The word on the street.</h1>
                <p>Fewer tries. Fewer points. Higher up.</p>
              </div>
            </div>
            <div className="distribution-panel">
              <div className="chart-heading">
                <div>
                  <h2>Today, in a few words.</h2>
                  <p>
                    {board.total.toLocaleString()} completed{" "}
                    {board.total === 1 ? "puzzle" : "puzzles"}
                    {board.local ? " · local preview" : " worldwide"}
                  </p>
                </div>
                <span className="chart-badge">DAILY DISTRIBUTION</span>
              </div>
              <div
                className="histogram"
                role="img"
                aria-label={
                  "Today’s point distribution: " +
                  board.distribution
                    .map(
                      (count, i) =>
                        `${i === 5 ? "Unsolved" : i + 1 + " points"}: ${count}`,
                    )
                    .join(", ")
                }
              >
                {board.distribution.map((count, i) => (
                  <div
                    className={
                      "bar-column " +
                      (progress?.points === i + 1 ? "your-bar" : "")
                    }
                    key={i}
                  >
                    <span className="bar-count">{count}</span>
                    <div className="bar-track">
                      <div
                        className="bar"
                        style={{
                          height: count
                            ? `${Math.max(5, (count / Math.max(...board.distribution, 1)) * 100)}%`
                            : "2px",
                        }}
                      />
                    </div>
                    <span className="bar-label">
                      {i === 5 ? "Unsolved" : i + 1}
                    </span>
                    {progress?.points === i + 1 && (
                      <span className="you-marker">YOU</span>
                    )}
                  </div>
                ))}
              </div>
              <div className="chart-footer">
                <span>Verbatim points · hints included</span>
                <span>
                  {finished && dailyPercentile !== null
                    ? `Better than ${dailyPercentile}% of players`
                    : "Finish today’s quote to find your percentile."}
                </span>
              </div>
            </div>
            <div className="rank-heading">
              <h2>The leaderboard</h2>
              <div className="segmented" aria-label="Ranking period">
                <button
                  className={period === "all" ? "selected" : ""}
                  onClick={() => setPeriod("all")}
                >
                  All time
                </button>
                <button
                  className={period === "daily" ? "selected" : ""}
                  onClick={() => setPeriod("daily")}
                >
                  Today
                </button>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Player</th>
                    <th>Played</th>
                    <th>Solved</th>
                    <th>
                      Points <ChevronDown size={12} />
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {board.rows.map((row, i) => (
                    <tr key={i} className={row.you ? "your-row" : ""}>
                      <td className="rank-cell">
                        {String(row.rank).padStart(2, "0")}
                      </td>
                      <td>
                        <span className="player-avatar">
                          {String(row.name).charAt(0).toUpperCase()}
                        </span>
                        {row.name}
                        {row.you && <span className="table-you">YOU</span>}
                      </td>
                      <td>{row.played}</td>
                      <td>{Math.round((row.solved / row.played) * 100)}%</td>
                      <td className="points-cell">{row.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {boardLoading ? (
                <div className="table-empty">
                  <LoaderCircle className="spin" size={24} />
                  <p>Gathering the words…</p>
                </div>
              ) : (
                !board.rows.length && (
                  <div className="table-empty">
                    <BarChart3 size={28} strokeWidth={1.3} />
                    <h3>The first word could be yours.</h3>
                    <p>Finish a quote and log in to join the rankings.</p>
                    <button className="secondary-button" onClick={start}>
                      Play today’s quote
                    </button>
                  </div>
                )
              )}
            </div>
            <p className="leaderboard-note">
              Total points determine rank. Lower is better. Tied totals share a
              rank; puzzles played gives context.
            </p>
          </section>
        )}
      </main>

      <footer className="site-footer">
        <span className="footer-brand">
          verbatim<span> / </span>
          <span>A few words, every day.</span>
        </span>
        <span className="next-quote">
          <span className="live-dot" /> Next quote in{" "}
          <time>{countdown || "00:00:00"}</time>
        </span>
        <button
          className="text-button footer-help"
          onClick={() => setModal("rules")}
        >
          Made for curious minds <CircleHelp size={14} />
        </button>
      </footer>

      <dialog
        ref={dialog}
        onCancel={() => setModal(null)}
        onClick={(e) => {
          if (e.target === dialog.current) setModal(null);
        }}
        className="modal"
      >
        <button
          className="modal-close icon-button"
          onClick={() => setModal(null)}
          aria-label="Close dialog"
        >
          <X size={20} />
        </button>
        {modal === "rules" ? (
          <div className="rules-content">
            <span className="eyebrow">A DAILY EXERCISE IN REMEMBERING</span>
            <h2>
              A familiar voice.
              <br />
              Your choice of words.
            </h2>
            <p>
              Fill each space with one word to recreate a famous quote. The
              speaker and date are your starting clues.
            </p>
            <ol>
              <li>
                <strong>Five chances, every day.</strong> Each complete
                submission costs one. A hint costs one too, and can only be used
                once.
              </li>
              <li>
                <strong>Follow the colors.</strong> Red is far off, orange is
                warmer, yellow is close, and green is the exact word in the
                right place. Similarity reflects spelling, placement, and a
                small curated synonym list.
              </li>
              <li>
                <strong>Less is more.</strong> Solve in two chances, earn two
                points. An unsolved puzzle earns six. Hints count toward your
                score.
              </li>
            </ol>
            <p className="rules-note">
              Capitalization and punctuation don’t matter. Everyone plays the
              same quote; a new one arrives at midnight UTC. Log in to save
              across devices and join the leaderboard.
            </p>
            <button
              className="primary-button full-width"
              onClick={() => {
                setModal(null);
                start();
              }}
            >
              Let’s quote
            </button>
          </div>
        ) : modal === "login" ? (
          <Login onClose={() => setModal(null)} />
        ) : null}
      </dialog>
    </div>
  );
}

function message(e: unknown) {
  if (e instanceof Error && "code" in e) {
    const code = String(e.code);
    if (code.includes("invalid-credential"))
      return "The email or password is incorrect.";
    if (code.includes("email-already-in-use"))
      return "This email already has an account. Choose Log in.";
    if (code.includes("weak-password"))
      return "Use a password with at least six characters.";
    if (code.includes("popup-closed"))
      return "Sign-in was closed. You can try again.";
    if (code.includes("too-many-requests"))
      return "Too many attempts. Please try again later.";
  }
  return e instanceof Error
    ? e.message
    : "Something went wrong. Please try again.";
}
function Login({ onClose }: { onClose: () => void }) {
  const [signup, setSignup] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError("");
    const data = new FormData(e.currentTarget);
    try {
      if (signup) {
        const result = await createUserWithEmailAndPassword(
          auth(),
          String(data.get("email")),
          String(data.get("password")),
        );
        await updateProfile(result.user, {
          displayName:
            String(data.get("name")).trim().slice(0, 40) || "Word lover",
        });
        await result.user.getIdToken(true);
      } else
        await signInWithEmailAndPassword(
          auth(),
          String(data.get("email")),
          String(data.get("password")),
        );
      onClose();
    } catch (e) {
      setError(message(e));
    } finally {
      setPending(false);
    }
  }
  async function google() {
    setPending(true);
    setError("");
    try {
      await signInWithPopup(auth(), new GoogleAuthProvider());
      onClose();
    } catch (e) {
      setError(message(e));
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="login-content">
      <span className="modal-brand">v.</span>
      <h2>
        Your words.
        <br />
        Your progress.
      </h2>
      <p>Save your daily discoveries and see where you stand.</p>
      {!firebaseConfigured && (
        <div className="setup-note">
          You’re in the local preview. Firebase login needs to be connected
          before accounts are available. Your guest game is saved on this
          device.
        </div>
      )}
      <button
        className="secondary-button full-width"
        disabled={pending || !firebaseConfigured}
        onClick={() => void google()}
      >
        <span className="google-g">G</span> Continue with Google
      </button>
      <div className="or-divider">
        <span />
        or use email
        <span />
      </div>
      <form onSubmit={(e) => void submit(e)}>
        {signup && (
          <label>
            Display name
            <input
              name="name"
              required
              maxLength={40}
              autoComplete="nickname"
              placeholder="What should we call you?"
            />
          </label>
        )}
        <label>
          Email
          <input
            type="email"
            name="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
          />
        </label>
        <label>
          Password
          <input
            type="password"
            name="password"
            required
            minLength={6}
            autoComplete={signup ? "new-password" : "current-password"}
            placeholder="At least 6 characters"
          />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button
          className="primary-button full-width"
          disabled={pending || !firebaseConfigured}
        >
          {pending && <LoaderCircle className="spin" size={16} />}{" "}
          {signup ? "Create account" : "Log in"}
        </button>
      </form>
      <p className="signup-toggle">
        {signup ? "Already a player?" : "New to Verbatim?"}{" "}
        <button
          className="text-button"
          onClick={() => {
            setSignup(!signup);
            setError("");
          }}
        >
          {signup ? "Log in" : "Create an account"}
        </button>
      </p>
    </div>
  );
}
