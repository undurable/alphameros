# Alphameros — specs for the coding agent

Repo: `undurable/alphameros` (part of the Undurable lab, github.com/undurable, undurable.com).
Name: **Alphameros** = ἄλφα (álpha, "alphabet") + ἐφήμερος (ephḗmeros, "ephemeral"): the ephemeral alphabet.
Tagline: *A Greek course that forgets, unless you remember it.*
Language of code, UI, docs, commits: **English**. Greek is always shown with a Latin transliteration next to it.

## 1. Product

An online, interactive Ancient Greek course in the style of Duolingo, where **knowledge decays unless practiced**.
Users have **accounts**; progress is stored on the server and follows them across devices.
The learner is the "last speaker" of a language with no speakers: it survives only while someone reproduces it.
Theme: impermanence, "eternity bias". We do not preserve the language in storage; we show that people keep it alive.

Core mechanics:

1. **Fading lexicon.** Each learned word has `vitality` in [0, 1] that decays with time. As it drops, the word loses letters, then syllables, until only a shadow is left. Review restores it.
2. **Fragment exercises.** Texts are fragments with lacunae (holes), like papyri/ostraka. The exercise is to reconstruct the missing words or letters. Public-domain texts only.
3. **Fading scaffolding.** The learner starts with transliteration. As they master the Greek letters, the transliteration fades; if letter vitality drops, it comes back.
4. **Shared lexicon.** Each word also has a community vitality, computed from all learners: words nobody practices fade for everyone. Aggregate and anonymous.

## 2. Principles and constraints

- Online-first web app with accounts and sync. The site may cache assets (PWA) so lessons already loaded work briefly offline, but offline use is a bonus, not a requirement.
- Server is the source of truth for learner state; the client keeps a local cache and syncs.
- Gentle decay: no streak punishment, no guilt. Fading is information.
- Content is data (files in `/content`), never hard-coded in components. Content is static and shipped with the app (not in the database).
- Small, boring, well-tested. Pure functions for decay, transliteration and fading render, shared by client and server.
- Accessibility: faded text must always be readable on demand (tap/hold to reveal); respect `prefers-reduced-motion`; contrast AA.
- Copyright: only public-domain texts and sentences we write ourselves; record source, edition and license for every fragment.
- Privacy (the owner is in the EU, so GDPR applies): collect the minimum (email, display name optional, learning state); no ads, no third-party trackers; account deletion that really deletes; data export as JSON; short privacy policy; cookie use limited to the session cookie.

## 3. Stack

- Frontend: Astro + TypeScript (strict) for static pages (landing, manifesto, docs) and **React** islands (`client:only="react"`) for the app screens. Not Next.js.
- Backend: **Node.js (LTS) + Hono** with **SQLite** (`better-sqlite3`, WAL mode) for users and learner state, accessed through **Drizzle ORM** with versioned migrations. Same repo, `/api` folder. Runs as a single process on a VPS. No vendor-specific services: the app must run on any Linux box.
- Auth (defaults, owner can change): **passwordless**: email magic link (primary) and Sign in with Google and GitHub (optional). No password storage. Sessions in httpOnly, Secure, SameSite=Lax cookies; session records in SQLite. Use a maintained auth library (e.g. Better Auth) rather than hand-rolling crypto; ask before choosing.
- Email sending for magic links: a transactional provider (e.g. Resend, Postmark or an EU provider; or plain SMTP). Provider choice is an open question; abstract it behind an interface.
- Client cache: IndexedDB via `idb` behind a `StorageAdapter`, used as a cache and for guest mode (see below).
- Validation: `zod` shared between client and server (content schemas and API payloads).
- Tests: `vitest` (unit; API tests against an in-memory SQLite), Playwright e2e smoke test.
- Hosting: a single Linux VPS in the EU (provider chosen by the owner), under a subdomain of undurable.com. Docker Compose with the Node API and **Caddy** as reverse proxy (automatic HTTPS) serving the static Astro build. Cloudflare may be used only for DNS/proxy, not as a dependency. Provide `Dockerfile`, `docker-compose.yml` and `docs/deploy.md`; do not provision or deploy anything yet.
- Backups (required before any real user): nightly consistent SQLite backup (`.backup` or Litestream), encrypted, copied off the server, with a documented and tested restore procedure. Also: unattended security updates, firewall, no root SSH, fail2ban or equivalent. Document in `docs/deploy.md`.
- Scheduled jobs (phase 4): `node-cron` inside the API process or a systemd timer, no external scheduler.
- No Rust in v1. Ask before adding any dependency beyond the above.

Defaults (the owner can override; record them in `docs/decisions.md`):
- Pronunciation: Erasmian convention, stated clearly in the UI. No audio in v1.
- Licenses: code MIT, content CC BY-SA 4.0.
- Polytonic Greek, stored NFC, with accents and breathings.

## 4. Guest mode and accounts

- A visitor can start the alphabet lesson as a guest (state in IndexedDB), like Duolingo. After the first lesson, prompt to create an account to save progress.
- On sign-up/sign-in, the guest state is merged into the account (per-item last-write-wins on `lastSeen`; vitality is recomputed, never summed).
- Sync: client sends review events (append-only); server computes and stores current state. This makes merging simple and keeps decay logic authoritative on the server.
- Time on the server is authoritative for `lastSeen`; client clock is never trusted for decay.

## 5. Repository layout (propose first, then confirm)

```
/content
  /alphabet/letters.yaml
  /lessons/001-*.yaml ...
  /lemmas/*.yaml
  /fragments/*.yaml
/src                 Astro + React app
  /lib/greek/        normalize, transliterate, syllabify (pure)
  /lib/decay/        vitality model + fading render (pure, shared)
  /lib/srs/          review scheduling (pure, shared)
  /lib/sync/         client sync, StorageAdapter, idb cache
  /components/       exercise islands
  /pages/
/api                 Node + Hono server: auth, sync, shared lexicon
  /db/               Drizzle schema and migrations
/deploy              Dockerfile, docker-compose.yml, Caddyfile
/docs                decisions.md, content-guide.md, pronunciation.md, privacy.md
```

## 6. Data model

Content (static files):
- `Letter`: id, upper, lower, name (Greek + translit), erasmian sound, translit.
- `Lemma`: id, greek, translit, gloss, pos, genitive and gender (nouns), principalParts (verbs), derivatives[], freqRank, stage, forms[], tags[].
- `Lesson`: id, order, title, objectives, lemmaIds[], letterIds[], patternIds[], exercises[].
- `Pattern`: id, stage, title, explanation, table (columns, rows of label + forms), related[].
- `Exercise`: id, type (`match`, `read-greek`, `type-translit`, `translate`, `order-words`, `parse`, `fill-ending`, `inflect`, `fill-lacuna`), prompt, answers, distractors.
- `Fragment`: id, author, work, edition, license, text with lacuna markup, glosses.

Database (SQLite):
- `users` (id, email, display_name, created_at), `sessions`, auth tables per the chosen library.
- `review_events` (user_id, item_type `lemma|letter|pattern`, item_id, result, at) — append-only.
- `learner_items` (user_id, item_type, item_id, vitality, tau, last_seen, reviews) — derived state.
- `lexicon_stats` (lemma_id, active_learners, community_vitality, updated_at) — aggregate only, no user identifiers; computed periodically.
- Migrations versioned; every schema change is a migration.

Decay:
- `vitality(t) = v0 * exp(-(t - lastSeen) / tau)`.
- `tau` grows on successful review and shrinks slightly on failure. Parameters in one config file.
- Fading render is **deterministic** from `(lemma, vitality)`: a word always loses its letters in the same order (seeded by lemma id). Thresholds in config.
- Time is injected (never call `Date.now()` inside pure functions) so tests are deterministic.
- Community vitality: combine per-learner vitality into an aggregate (e.g. mean over learners active in the last N days, damped when few learners). Define and document the formula in `docs/decisions.md`; do not expose individual data.

## 7. Phases and acceptance criteria

### Phase 0 — Setup
- Repo scaffold, lint, prettier, vitest, CI (typecheck, lint, tests, content validation, API tests).
- README, LICENSE files, `docs/decisions.md`.
- `lib/greek`: NFC normalization, transliteration (document the scheme), tests with real polytonic samples.
- API skeleton (Hono on Node) with a health endpoint, Drizzle migrations running, and `docker compose up` starting the full stack locally.
- **Done when:** `npm test` and CI pass; transliteration handles breathings, accents, iota subscript, diphthongs, final sigma; the stack runs locally with Docker Compose.

### Phase 1 — Alphabet, lessons and accounts (MVP)
- Alphabet lesson and exercises `match` and `read-greek`; 5 starter lessons, about 40 lemmas, simple sentences.
- Guest mode, then sign-up/sign-in (magic link), session handling, sign-out, account deletion, data export.
- Review events sync; server-side learner state; word list screen showing each word's vitality.
- Decay model implemented and unit-tested, **not yet visualised**.
- **Done when:** a new user can learn the alphabet as a guest, create an account, find progress on another device, delete the account and have all their data removed; decay tests cover edge cases (no reviews, long gaps, repeated successes/failures, merge of guest state).

### Phase 2 — The fading
- Fading render (letters drop, opacity/blur), shadow state, tap-to-reveal.
- Review session prioritising low-vitality words.
- Transliteration fading tied to letter vitality.
- **Done when:** visual fading works, reduced motion respected, accessibility checks pass.

### Phase 3 — Fragments
- `fill-lacuna` exercise, fragment viewer, gloss popups.
- 10–15 short public-domain fragments, each with verified source/license.

### Phase 4 — Shared lexicon
- Scheduled job (`node-cron`) computing `lexicon_stats`; public read-only endpoint; show community vitality on each word.
- Moderation/admin: central control by the owner (consistent with Undurable); rate limiting; abuse protection.

## 8. Working agreement for the agent

- Do Phase 0 and Phase 1 only. Do not start later phases unless asked.
- **First step:** propose the final repo structure, the zod content schemas, the SQLite/Drizzle schema and the auth library choice; wait for confirmation before building features.
- Pure, tested functions for transliteration, decay and fading render.
- Never hard-code lesson content in components.
- Never log or store secrets in the repo; use environment variables and a `.env.example`.
- Small commits, one concern each; keep README, `docs/decisions.md` and this spec updated when decisions change.
- Flag any content whose license you cannot verify instead of including it.
- When a requirement is ambiguous, pick the safe default, note it in `docs/decisions.md`, and continue.

## 9. Open questions for the owner (not blockers)

1. Auth library and which sign-in methods (magic link only, or also Google/GitHub).
2. Email provider for magic links.
3. ~~Textbook basis for the curriculum~~ Resolved: own sequence, see `docs/curriculum.md`.
4. Erasmian vs reconstructed pronunciation, and audio later (TTS vs recordings).
5. Minimum age for accounts and the exact privacy policy text.
