# Verbatim

A minimal daily quote game built with Next.js, TypeScript, Turso/libSQL accounts, and optional Firebase Google sign-in. Designed for Vercel.

## Local development

Requires Node.js 22.9 or later (Node 24 recommended).

```sh
npm install
npm run dev
```

Open http://127.0.0.1:3000. Without environment variables, guest play and email/password accounts use a persistent local `verbatim.db` SQLite database. The schema is created automatically. Google sign-in stays hidden until Firebase is configured, and leaderboard statistics are clearly labeled as local preview. There are no fabricated players or scores.

## Connect Turso

Create a **libSQL** database in Turso (this project uses `@libsql/client`). Copy `.env.example` to `.env.local`, set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`, then run:

```sh
npm run db:migrate
```

This creates the tables and indexes without dropping data. Run migrations against your production database before deploying. Keep the auth token server-side.

## Email/password accounts

Email registration, login, and logout work with Turso without Firebase. Run `npm run db:migrate` before deploying to create `accounts` and `account_sessions`. Emails are normalized and stored privately; public leaderboards use display names. Passwords require 12–256 characters and use salted scrypt hashes. Random session tokens are stored only as SHA-256 hashes in the database; HttpOnly, SameSite=Lax cookies expire after 30 days and use Secure in production. Logout revokes the server session. Database-backed per-email and per-IP limits restrict authentication attempts, and mutations require a same-origin request. Guest progress transfers into the account on the next game load, preserving existing account results.

Email verification, password reset delivery, and automatic linking to Firebase accounts are not implemented. Google identities and email/password accounts remain separate.

## Connect Firebase (optional Google sign-in)

1. Create a Firebase project and register a web app.
2. Enable **Google** under Authentication > Sign-in method. Email/password registration uses Turso.
3. Add your local hostname and Vercel/custom domain to Authentication > Settings > Authorized domains.
4. Copy the web configuration values to the four `NEXT_PUBLIC_FIREBASE_*` variables in `.env.local`.
5. Generate a service account in Project settings > Service accounts. Set `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY`. Store the private key as a quoted value with escaped `\n` newlines. Never prefix a service-account secret with `NEXT_PUBLIC_`.
6. Set `SESSION_SECRET` to a random secret of at least 32 bytes. A Node example: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

The browser sends a Firebase ID token; the server verifies its signature, expiry, and revocation with the Admin SDK. Guest cookies are HttpOnly and HMAC-signed. On login, server-recorded guest history transfers to the account where no account result already exists. Existing account progress takes precedence. Guest history is then removed to avoid duplicate daily statistics. Public names never use email as a fallback.

## Deploy on Vercel

1. Push this directory to a Git repository and import it into Vercel.
2. Use the detected Next.js preset and `npm run build`.
3. Set `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, and `SESSION_SECRET` for the Production environment. Guest play and email/password accounts need no Firebase variables; add those when you are ready to enable Google sign-in.
4. Run `npm run db:migrate` locally with your production Turso variables, or from your CI before deployment.
5. Deploy. When enabling Firebase, add the resulting domain to Firebase authorized domains. Redeploy after changing environment variables; `NEXT_PUBLIC_` values are compiled into the frontend.

No scheduled Vercel function is needed: puzzles are selected by the UTC day and stored on first access. Vercel deployment requires Turso and the signing secret; it never falls back to ephemeral SQLite storage.

## Rules

- One shared daily quote, resetting at midnight UTC.
- Arrange the scattered word choices into the quote. Drag a word onto a box, or tap a word and then a box. Drag between occupied boxes to swap words; return a word to the bank by dropping it there or selecting it and tapping its box again. Delete/Backspace also clears a focused box.
- All empty boxes are the same size; filled boxes resize to their placed word. The daily word bank includes every answer word (including repeated occurrences) and six distractors, shuffled without exposing answer order.
- The game fits the viewport in portrait and landscape. Clicking Get hint spends one chance and keeps the hint visible at the top until the game ends, including after refreshes. The home title gently drifts after landing, and the Quote button fades the home screen out before the game slides in; both respect reduced-motion preferences. The header and favicon use the matching black quotation marks on a rounded white square.
- Five total chances. Each valid submission costs one; the one-time hint costs one.
- Correct words turn green. Other colors estimate spelling, placement, and a small curated synonym vocabulary; this is not a general semantic AI model.
- Capitalization, apostrophes, and punctuation do not affect correctness. The currently published translation is the accepted English wording.
- Winning points equal chances spent, including hints. Failure scores six. Lower totals rank higher, with ties sharing a rank.
- Daily histograms use points, including hints, and include completed guest games. Registered users with completed puzzles appear in the leaderboard. Percentiles count strictly worse completed results, without counting ties as worse.
- Cumulative totals favor players with fewer completed puzzles; the table shows puzzles played and solve rate for context.

## Quote collection and operations

`src/lib/quote-collection.ts` contains 62 distinct sourced quotes scheduled daily from November 1, 2026 through January 1, 2027, inclusive. `src/lib/quotes.ts` is the server-only gameplay entry point. Each excerpt includes its author, publication/speech date, source URL, and hint. The 50 added excerpts come from public-domain editions of Pride and Prejudice, Alice’s Adventures in Wonderland, The Adventures of Sherlock Holmes, The Picture of Dorian Gray, and The Great Gatsby; authors are interleaved. Approximate dates and translations are labeled. After the dated collection ends, gameplay cycles through the 62 quotes; add more dated entries before then to keep new releases unique. Puzzle numbering starts on November 1.

The `puzzles` table snapshots the chosen quote by UTC date, so source edits cannot change a puzzle in progress. You can schedule a specific future puzzle by inserting a row into `puzzles` with its `YYYY-MM-DD` day and JSON `data` containing `text`, `author`, `date`, `hint`, and `source` before the first visit that day. Keep consecutive speakers distinct. Never expose that table through a public database API.

## Validation

```sh
npm run test
npm run test:auth
npm run typecheck
npm run build
```

Gameplay mutations use write transactions, authoritative server scoring, an expected-attempt counter for concurrent-tab protection, and same-origin checks. Per-player request counters and the five-chance daily cap limit game actions. Guest identities remain device-specific and can be reset by clearing cookies; preventing deliberate mass guest creation would require a separate abuse-prevention service. Invalid requests do not spend chances.

The UI supports keyboard controls, native modal focus trapping, descriptive input labels, color-independent status feedback, reduced motion, mobile layouts, and persistent dark mode. Motion uses transforms/opacity rather than continuous layout animation. The system font fallback works if the optional Google Fonts stylesheet cannot load.

## API

The **Quote Book** tab lists every released daily quote, ordered newest first, including unplayed dates from November 1. Each clickable row shows only its calendar date and the player’s points (a dash until completed). It opens that day’s playable puzzle at `/quote-book/YYYY-MM-DD`, with the same five chances, hints, word bank, and saved progress as the daily game. Released scheduled quotes are inserted lazily without overwriting existing puzzle snapshots or creating player results. Personal totals count only actual progress. Future dates are excluded on the server, including direct date requests and future pagination cursors. Past unfinished games can be resumed. Answers and sources stay hidden for every date until that player completes the puzzle. Guest records use the signed device cookie; Firebase accounts use their verified identity, and guest history transfers at login. Archive queries are private and load older records in pages of 30; no new database migration is needed.

- `GET /api/game`: daily metadata and current progress; `?day=YYYY-MM-DD` selects a released puzzle from November 1 onward; answers and sources are returned only after completion.
- `GET /api/auth`: the current Turso account's public profile, or null.
- `POST /api/auth`: `{action: "signup" | "login" | "logout", email?, password?, name?}`; creates or revokes an HttpOnly account session. Signup requires a display name, email, and password; login requires email and password.
- `POST /api/game`: `{type: "submit" | "hint", day, expectedUsed, words?}`. Append `?day=YYYY-MM-DD` to submit to a specific released puzzle; the body day must match. Mutations require the matching Origin and an existing signed guest cookie or verified Firebase token.
- `GET /api/leaderboard?period=all|daily`: real daily distribution and registered player rankings.
- `GET /api/quote-book?before=YYYY-MM-DD`: released quotes with the current player’s private progress, summary totals, and next-page cursor. `?day=YYYY-MM-DD` returns a single released entry for the detail page, or 404 for unavailable dates. The optional date is exclusive. Future puzzles and other players' history are never returned.

References: [Next.js route responses](https://nextjs.org/docs/app/api-reference/functions/next-response), [Turso TypeScript SDK](https://docs.turso.tech/sdk/ts/reference), [Firebase token verification](https://firebase.google.com/docs/auth/admin/verify-id-tokens).

## SEO

Set `NEXT_PUBLIC_SITE_URL` to the production origin (for example `https://example.com`) so canonical URLs, `sitemap.xml`, `robots.txt` and social cards use your domain; on Vercel it falls back to the production deployment URL. Set `GOOGLE_SITE_VERIFICATION` to the Search Console HTML-tag value, then submit `/sitemap.xml` in Search Console.

- `src/lib/site.ts`: site name, description, keywords and URL helpers.
- `src/app/sitemap.ts`: home, `/how-to-play`, `/quotes` and every released past `/quote-book/YYYY-MM-DD`, refreshed hourly. Today's and future puzzles are excluded and marked `noindex`.
- Crawlable server pages: `/how-to-play` (rules, FAQ and HowTo structured data) and `/quotes` (archive of past puzzles by number, author and date). Quote text and hints never appear in metadata, so past puzzles stay playable.
- Icons: `src/app/favicon.ico` (48/32/16), `icon.svg`, `icon1.png` (96×96, a multiple of 48 as Google requires), `apple-icon.png` (180×180), and `public/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` for the web manifest. `opengraph-image.tsx` renders the 1200×630 share card.
