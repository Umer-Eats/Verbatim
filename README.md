# Verbatim

A minimal daily quote game built with Next.js, TypeScript, Turso/libSQL, and Firebase Authentication. Designed for Vercel.

## Local development

Requires Node.js 22.9 or later (Node 24 recommended).

```sh
npm install
npm run dev
```

Open http://127.0.0.1:3000. Without environment variables, guest play uses a persistent local `verbatim.db` SQLite database. The schema is created automatically. Authentication stays disabled until Firebase is configured, and leaderboard statistics are clearly labeled as local preview. There are no fabricated players or scores.

## Connect Turso

Create a **libSQL** database in Turso (this project uses `@libsql/client`). Copy `.env.example` to `.env.local`, set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`, then run:

```sh
npm run db:migrate
```

This creates the tables and indexes without dropping data. Run migrations against your production database before deploying. Keep the auth token server-side.

## Connect Firebase

1. Create a Firebase project and register a web app.
2. Enable **Google** and **Email/Password** under Authentication > Sign-in method.
3. Add your local hostname and Vercel/custom domain to Authentication > Settings > Authorized domains.
4. Copy the web configuration values to the four `NEXT_PUBLIC_FIREBASE_*` variables in `.env.local`.
5. Generate a service account in Project settings > Service accounts. Set `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY`. Store the private key as a quoted value with escaped `\n` newlines. Never prefix a service-account secret with `NEXT_PUBLIC_`.
6. Set `SESSION_SECRET` to a random secret of at least 32 bytes. A Node example: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

The browser sends a Firebase ID token; the server verifies its signature, expiry, and revocation with the Admin SDK. Guest cookies are HttpOnly and HMAC-signed. On login, server-recorded guest history transfers to the account where no account result already exists. Existing account progress takes precedence. Guest history is then removed to avoid duplicate daily statistics. Public names never use email as a fallback.

## Deploy on Vercel

1. Push this directory to a Git repository and import it into Vercel.
2. Use the detected Next.js preset and `npm run build`.
3. Add every environment variable from `.env.example` with real values, including `SESSION_SECRET`.
4. Run `npm run db:migrate` locally with your production Turso variables, or from your CI before deployment.
5. Deploy and add the resulting domain to Firebase authorized domains. Redeploy after changing `NEXT_PUBLIC_` values, which are compiled into the frontend.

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

`src/lib/quotes.ts` contains an initial 12-day rotation, with a source URL, author, publication/speech date, and hint for each excerpt. Some excerpts are taken from plays, poems, and books rather than spoken remarks; approximate dates and translations are labeled. The collection repeats after 12 days. Expand this curated collection before a long-running public launch; the initial collection is deliberately bounded rather than relying on unreliable automated attribution.

The `puzzles` table snapshots the chosen quote by UTC date, so source edits cannot change a puzzle in progress. You can schedule a specific future puzzle by inserting a row into `puzzles` with its `YYYY-MM-DD` day and JSON `data` containing `text`, `author`, `date`, `hint`, and `source` before the first visit that day. Keep consecutive speakers distinct. Never expose that table through a public database API.

## Validation

```sh
npm run test
npm run typecheck
npm run build
```

Gameplay mutations use write transactions, authoritative server scoring, an expected-attempt counter for concurrent-tab protection, and same-origin checks. Per-player request counters and the five-chance daily cap limit game actions. Guest identities remain device-specific and can be reset by clearing cookies; preventing deliberate mass guest creation would require a separate abuse-prevention service. Invalid requests do not spend chances.

The UI supports keyboard controls, native modal focus trapping, descriptive input labels, color-independent status feedback, reduced motion, mobile layouts, and persistent dark mode. Motion uses transforms/opacity rather than continuous layout animation. The system font fallback works if the optional Google Fonts stylesheet cannot load.

## API

The **Quote Book** tab is a personal archive of played puzzles, ordered newest first. It shows original quote sources, points, hint use, and color-coded submissions. Past unfinished games can be reviewed without being assigned a completed score. Today's answer stays hidden until the game ends. Guest records use the signed device cookie; Firebase accounts use their verified identity, and guest history transfers at login. Archive queries are private and load older records in pages of 30; no new database migration is needed.

- `GET /api/game`: daily metadata and current progress; answers and sources are returned only after completion.
- `POST /api/game`: `{type: "submit" | "hint", day, expectedUsed, words?}`. Mutations require the matching Origin and an existing signed guest cookie or verified Firebase token.
- `GET /api/leaderboard?period=all|daily`: real daily distribution and registered player rankings.
- `GET /api/quote-book?before=YYYY-MM-DD`: the current player's quote archive, summary totals, and next-page cursor. The optional date is exclusive. Future puzzles and other players' history are never returned.

References: [Next.js route responses](https://nextjs.org/docs/app/api-reference/functions/next-response), [Turso TypeScript SDK](https://docs.turso.tech/sdk/ts/reference), [Firebase token verification](https://firebase.google.com/docs/auth/admin/verify-id-tokens).
