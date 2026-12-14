"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  BarChart3,
  ChevronDown,
  CircleHelp,
  Globe2,
  LoaderCircle,
  LogIn,
  Moon,
  Sun,
  X,
} from "lucide-react";
import {
  GoogleAuthProvider,
  onIdTokenChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import Link from "next/link";
import { auth, firebaseConfigured } from "@/lib/firebase";
import { readApiResponse } from "@/lib/api-response";
import { percentile } from "@/lib/game";
import { DailyGame, type Puzzle } from "@/components/daily-game";
import { AnimatedTitle } from "@/components/animated-title";
import { QuoteBook } from "@/components/quote-book";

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
type MainView = "home" | "game" | "leaderboard" | "quote-book";
type AccountUser = { uid: string; displayName: string | null };
const emptyBoard: Board = {
  distribution: [0, 0, 0, 0, 0, 0],
  total: 0,
  local: false,
  rows: [],
};

export function HomePage() {
  const [view, setView] = useState<MainView>("home");
  const [leavingHome, setLeavingHome] = useState(false);
  const pageTransitionTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [user, setUser] = useState<AccountUser | null>(null);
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
      return readApiResponse(response);
    },
    [],
  );

  const loadGame = useCallback(async () => {
    setLoading(true);
    try {
      const data: Puzzle = await request("/api/game");
      setPuzzle(data);
      setError("");
    } catch (e) {
      setError(message(e));
    } finally {
      setLoading(false);
    }
  }, [request]);

  const refreshAccount = useCallback(async () => {
    const data = await request("/api/auth");
    setUser(data.user || userRef.current);
    await loadGame();
  }, [request, loadGame]);

  async function logout() {
    try {
      await request("/api/auth", {
        method: "POST",
        body: JSON.stringify({ action: "logout" }),
      });
      if (firebaseConfigured) await signOut(auth());
      userRef.current = null;
      setUser(null);
      setPuzzle(null);
      setBoard(emptyBoard);
      await loadGame();
    } catch (e) {
      setError(message(e));
    }
  }

  useEffect(() => {
    const requestedView = new URLSearchParams(window.location.search).get(
      "view",
    );
    if (
      requestedView === "quote-book" ||
      requestedView === "game" ||
      requestedView === "leaderboard"
    )
      setView(requestedView);
    setTheme(document.documentElement.dataset.theme || "light");
    if (firebaseConfigured)
      return onIdTokenChanged(auth(), (next) => {
        userRef.current = next;
        void refreshAccount().catch((e) => {
          setError(message(e));
          setLoading(false);
        });
      });
    void refreshAccount().catch((e) => {
      setError(message(e));
      setLoading(false);
    });
  }, [refreshAccount]);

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
  async function playAction(type: "hint" | "submit", words?: string[]) {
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
  useEffect(
    () => () => {
      if (pageTransitionTimer.current)
        clearTimeout(pageTransitionTimer.current);
    },
    [],
  );

  function navigate(next: MainView) {
    if (pageTransitionTimer.current) clearTimeout(pageTransitionTimer.current);
    pageTransitionTimer.current = null;
    setLeavingHome(false);
    setView(next);
  }

  function start() {
    if (!puzzle || pageTransitionTimer.current) return;
    setError("");
    if (
      view === "home" &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setLeavingHome(true);
      pageTransitionTimer.current = setTimeout(() => navigate("game"), 180);
    } else navigate("game");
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
    <div
      className={
        "site-shell" +
        (view === "game" ? " game-active" : "") +
        (leavingHome ? " home-transition" : "")
      }
    >
      <header className="site-header">
        <button
          className="brand"
          onClick={() => {
            navigate("home");
            setError("");
          }}
          aria-label="Verbatim home"
        >
          <img
            className="brand-icon"
            src="/brand-icon.svg"
            width="32"
            height="32"
            alt=""
          />
        </button>
        <nav aria-label="Main navigation">
          <button
            className={
              "nav-link " + (view === "home" || view === "game" ? "active" : "")
            }
            onClick={() => {
              navigate("home");
              setError("");
            }}
          >
            Verbatim
          </button>
          <button
            className={"nav-link " + (view === "leaderboard" ? "active" : "")}
            onClick={() => {
              navigate("leaderboard");
              setError("");
            }}
          >
            Leaderboard
          </button>
          <button
            className={"nav-link " + (view === "quote-book" ? "active" : "")}
            onClick={() => {
              navigate("quote-book");
              setError("");
            }}
          >
            Quote Book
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
              onClick={() => void logout()}
              title="Click to sign out"
              aria-label="Sign out"
            >
              <span className="avatar">{(user.displayName || "W")[0]}</span>
              <span className="login-label">
                {user.displayName?.split(" ")[0] || "Sign out"}
              </span>
            </button>
          ) : (
            <button
              className="login-button"
              aria-label="Log in"
              onClick={() => setModal("login")}
            >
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
          <div
            className={"home-view" + (leavingHome ? " is-leaving" : "")}
            inert={leavingHome}
          >
            <section className="hero" aria-labelledby="hero-title">
              <AnimatedTitle />
              <p className="hero-description">
                Some words stay with us.
                <br />
                Can you remember them{" "}
                <span className="underlined-word">exactly?</span>
              </p>
              <button
                className="primary-button play-button"
                disabled={loading || !puzzle || leavingHome}
                onClick={start}
              >
                {finished
                  ? "View your quote"
                  : progress?.used
                    ? "Continue quote"
                    : "Quote"}
              </button>
              <p className="daily-caption">
                The daily quote game. One quote. Five chances. A new perspective
                every day.
              </p>
              <button className="how-button" onClick={() => setModal("rules")}>
                <CircleHelp size={15} /> How to play
              </button>
              <div className="edition">
                <span className="edition-line" />
                <span>{date}</span>
                <span className="edition-line" />
              </div>
            </section>
            <section className="how-grid" aria-label="The game in three steps">
              <article>
                <h2 className="step-heading">
                  <span>Find the missing words</span>
                </h2>
                <p>
                  A famous voice. An empty quote.
                  <br />
                  Arrange the words you think belong.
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
                <h2 className="step-heading">
                  <span>Follow the feeling</span>
                </h2>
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
                <h2 className="step-heading">
                  <span>Make every word count</span>
                </h2>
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
            <section className="home-about" aria-labelledby="home-about-title">
              <h2 id="home-about-title">
                A daily quote game for people who love words
              </h2>
              <p>
                Verbatim is a free online word game built around famous quotes.
                Every day brings one new quote from history, literature, film
                and pop culture. You see who said it, then rebuild their exact
                words from a bank of scattered words, verbatim. Color clues show
                how close each word is, and you have five chances to finish the
                quote.
              </p>
              <p>
                There is nothing to download and no sign-up needed. Play the
                Verbatim game in any browser on your phone or computer, then see
                how your score compares on the leaderboard.
              </p>
              <p className="home-about-links">
                <Link href="/how-to-play">How to play Verbatim</Link>
                <Link href="/quotes">Play past puzzles</Link>
              </p>
            </section>
          </div>
        )}

        {view === "game" && puzzle && (
          <DailyGame
            key={puzzle.day + ":" + (user?.uid || "guest")}
            puzzle={puzzle}
            busy={busy}
            onAction={playAction}
            onShare={share}
            copied={copied}
            onLeaderboard={() => navigate("leaderboard")}
            percentile={dailyPercentile}
          />
        )}

        {view === "quote-book" && (
          <QuoteBook
            key={user?.uid || "guest"}
            request={request}
            revision={puzzle}
            onPlay={start}
            onLogin={() => setModal("login")}
          />
        )}

        {view === "leaderboard" && (
          <section className="leaderboard-view">
            <div className="game-heading">
              <div>
                <h1>The word on the street.</h1>
                <p>Fewer tries. Fewer points. Higher up.</p>
              </div>
              <Globe2
                className="leaderboard-globe"
                size={16}
                aria-hidden="true"
              />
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
        <span className="footer-tagline">A few words, every day.</span>
        <nav className="footer-links" aria-label="More about Verbatim">
          <Link href="/how-to-play">How to play</Link>
          <Link href="/quotes">Past puzzles</Link>
        </nav>
        <span className="next-quote">
          Next quote in <time>{countdown || "00:00:00"}</time>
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
              Drag words from the scattered choices into the spaces to recreate
              a famous quote. You can also tap a word, then tap a space. The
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
          <Login onClose={() => setModal(null)} onSignedIn={refreshAccount} />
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
function Login({
  onClose,
  onSignedIn,
}: {
  onClose: () => void;
  onSignedIn: () => Promise<void>;
}) {
  const [signup, setSignup] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError("");
    const data = new FormData(e.currentTarget);
    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: signup ? "signup" : "login",
          email: String(data.get("email")),
          password: String(data.get("password")),
          ...(signup ? { name: String(data.get("name")) } : {}),
        }),
      });
      await readApiResponse(response);
      await onSignedIn();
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
      <img
        className="brand-icon modal-quote-icon"
        src="/brand-icon.svg"
        width="40"
        height="40"
        alt="Verbatim"
      />
      <h2>
        Your words.
        <br />
        Your progress.
      </h2>
      <p>Save your daily discoveries and see where you stand.</p>
      <button
        type="button"
        className="secondary-button full-width"
        disabled={pending || !firebaseConfigured}
        onClick={() => void google()}
        aria-describedby={
          !firebaseConfigured ? "google-signin-status" : undefined
        }
      >
        <span className="google-g" aria-hidden="true">
          G
        </span>{" "}
        Continue with Google
      </button>
      {!firebaseConfigured && (
        <p id="google-signin-status" className="setup-note">
          Google sign-in is being set up. You can use email below.
        </p>
      )}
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
            maxLength={254}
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
            minLength={signup ? 12 : 1}
            maxLength={256}
            autoComplete={signup ? "new-password" : "current-password"}
            placeholder={signup ? "At least 12 characters" : "Your password"}
          />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="primary-button full-width" disabled={pending}>
          {pending && <LoaderCircle className="spin" size={16} />}{" "}
          {signup ? "Create account" : "Log in"}
        </button>
      </form>
      <p className="signup-toggle">
        {signup ? "Already a player?" : "New to Verbatim?"}{" "}
        <button
          className="text-button"
          disabled={pending}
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
