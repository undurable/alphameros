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
