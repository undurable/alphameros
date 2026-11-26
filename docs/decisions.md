# Decisions

Defaults and choices made while building. The owner can override any of them;
update this file when that happens. Newest last.

## 2026-11-26 — Confirmed with the owner before Phase 0

- **Single npm package**, no workspaces. Shared pure code lives in `src/lib`
  and is imported by the API with relative `.ts` paths.
- **Auth: Better Auth**, magic link only for the MVP. Google/GitHub later
  (they need OAuth apps and extra privacy-policy text).
- **Email**: `Mailer` interface with a console implementation for development
  and SMTP (nodemailer) for production, so any provider can be used.
- **Guest events get server time on merge.** The client clock is never trusted:
  events recorded as a guest receive `at` = server receive time (order kept);
  the client time is stored in `client_at` for information only. Effect: words
  learned as a guest look fresh at sign-up time.
- **Dependencies** beyond SPEC §3, approved: `yaml`, `nodemailer`,
  `@hono/node-server`, `drizzle-kit`, eslint + typescript-eslint + prettier,
  `@astrojs/react`, `fake-indexeddb`.

## 2026-11-26 — Phase 0

- **Node 26 (current LTS)**, pinned in `.nvmrc`. The API runs TypeScript
  directly with Node's built-in type stripping (`node api/index.ts`), so no
  build step and no `tsx` (dropped from the approved list).
  `erasableSyntaxOnly` is on to keep the code compatible (no enums,
  no parameter properties).
- **TypeScript 6.0, not 7.** TS 7 is out, but typescript-eslint and
  `@astrojs/check` do not support it yet. Revisit when they do.
- **Astro 7** (current major), static output.
- **Transliteration scheme** documented in `docs/transliteration.md`.
  Accents are dropped by default and available as an option. ᾳ → āi so that it
  differs from αι → ai. Initial ρ is always rh.
- **Elision mark** stored as U+2019 (’). All variants (', ʼ, ᾽, ᾿) are folded to it.
- **Content Greek must be normalized** (NFC + final sigma), and hand-written
  transliterations are validated against the scheme. Single letter forms are
  only required to be NFC (a lone σ must not become ς).
- **`users` table follows Better Auth's core user model** (`id`, `email`,
  `email_verified`, `name` → column `display_name`, `image`, timestamps), so
  Phase 1 adds only session/account/verification tables. `display_name`
  defaults to `''` because the library requires a non-null name.
- **`lexicon_stats`** is not created yet; it arrives with Phase 4.
- **Timestamps** in learner tables are integers in ms since epoch (UTC).
- **API clock is injected** (`createApp({ db, now })`); handlers must use
  `c.get('now')()`, never `Date.now()`.
- **Docker**: one Dockerfile, two targets (`api` on node:26-alpine, `web` on
  caddy:2-alpine). better-sqlite3 ships prebuilt binaries (including musl), so
  its install script is denied in `allowScripts` and no compiler is needed.
- **Prettier does not format `/content`**: YAML there is hand-formatted
  (compact tables) and checked by the content validator instead.
- **Content Security Policy postponed to Phase 1**: Astro islands inline a
  small loader script, so the CSP must be designed together with the islands
  (hashes or Astro's CSP support).
- **Copyright holder** in LICENSE is "Undurable". Change if a person or legal
  entity should be named.
- **`syllabify`** (listed in SPEC §5) is deferred to Phase 2, where the
  fading render needs it.

## 2026-11-26 — Phase 1

- **Decay model** (`src/lib/decay`, parameters in `config.ts`):
  `vitality(t) = v0 · exp(−(t − lastSeen)/τ)`. First success: v0 = 1,
  τ = 1 day. On success τ is multiplied by `1 + 2.5 · (1 − v)`, where v is the
  vitality just before the review: reviewing a faded word strengthens it a lot,
  repeating it immediately adds almost nothing (no reward for cramming). On
  failure τ × 0.8 and v0 = 0.5 (the answer was just shown). τ is clamped to
  [4 hours, 365 days]. An item never reviewed has vitality 0.
- **Learner state is derived by replay.** The server stores review events
  (append-only, unique per user + client event id) and recomputes an item's
  state by replaying its whole history ordered by (server time, arrival).
  This makes sync idempotent and guest merge trivial: the guest outbox is
  uploaded after sign-in and replayed together with the account's history.
- **Client**: `LearnerClient` keeps an outbox and a cache in IndexedDB.
  Local updates are optimistic; the server's state replaces the cache after
  every sync. The client shows vitality against an estimate of the server
  clock (`serverNow` offset); decay itself is never computed from the client
  clock on the server.
- **Sign-out wipes the device copy** (after sending pending events). Signing
  in with a different account on the same device drops the previous cache.
- **Better Auth configuration**: magic links expire in 15 minutes, are single
  use and stored hashed; 5 requests per 15 minutes per IP; sessions last 60
  days, refreshed daily. Session rows never store IP or user agent (database
  hook); the IP is used in memory for rate limiting only, read from
  `X-Forwarded-For`, which Caddy overwrites with the client address.
  Drizzle adapter runs with `transaction: false` (better-sqlite3 is sync).
- **CSRF**: SameSite=Lax cookies, Better Auth's own origin checks, and for our
  routes any write carrying a cookie must have `Origin` = `PUBLIC_ORIGIN`.
- **Account deletion** deletes the user row (sessions, accounts, events and
  items cascade) and pending magic-link tokens for that email, then clears the
  cookie. Backups still contain the data until they rotate out (≤ 6 months),
  as stated in the privacy policy.
- **Fail-fast configuration**: on an `https` origin the API refuses to start
  with the development secret or without SMTP.
- **CSP** via Astro's built-in `security.csp` (hashes for its inline scripts
  and styles, in a `<meta>` tag). `script-src` has no `unsafe-inline`.
- **Exercises in Phase 1**: `match` and `read-greek` (multiple choice). Results
  are recorded per item after each exercise. A match pair counts as correct
  only if no mistake involved that item.
- **Transliteration in exercises** is shown under every Greek text unless the
  exercise asks for the reading itself (the answer equals the transliteration,
  or a letter match), where it would give the answer away.
- **Lessons**: alphabet + 5 starter lessons, 51 lemmas (slightly above the
  ~40 in the spec, to fill five themed lessons). All sentences written for
  Alphameros (CC BY-SA 4.0). Lessons are not locked; the next one is
  highlighted.
- **Fonts**: system fonts only (no web-font requests to third parties).
- **Minimum age 16** (GDPR default) until the owner decides (SPEC §9.5).
- **Privacy policy** is a draft: controller name and contact are placeholders.
- **E2E**: Playwright runs the production build served by the API process
  (`STATIC_DIR`) with a fresh database and a file mailer, and walks the whole
  Phase 1 acceptance journey.
- **`npm audit`** reports moderate issues in `drizzle-kit`'s dev-only
  dependencies (`@esbuild-kit`); not shipped in the API image.
