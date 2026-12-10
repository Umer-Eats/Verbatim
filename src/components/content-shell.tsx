import Link from "next/link";

// Server-rendered chrome for crawlable content pages (how to play, past quotes).
export function ContentShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="site-shell">
      <header className="site-header">
        <Link className="brand" href="/" aria-label="Verbatim home">
          <img
            className="brand-icon"
            src="/brand-icon.svg"
            width="32"
            height="32"
            alt=""
          />
        </Link>
        <nav aria-label="Main navigation">
          <Link className="nav-link" href="/">
            Play Verbatim
          </Link>
          <Link className="nav-link" href="/how-to-play">
            How to play
          </Link>
          <Link className="nav-link" href="/quotes">
            Past puzzles
          </Link>
        </nav>
      </header>
      <main className="content-page">{children}</main>
      <footer className="site-footer">
        <span className="footer-tagline">
          Verbatim · the daily quote game. A few words, every day.
        </span>
        <nav className="footer-links" aria-label="More about Verbatim">
          <Link href="/">Today’s quote</Link>
          <Link href="/how-to-play">How to play</Link>
          <Link href="/quotes">Past puzzles</Link>
        </nav>
      </footer>
    </div>
  );
}
