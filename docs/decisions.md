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
  `X-Forwarded-For`, which Caddy sets to exactly the client address (see the
  2026-12-03 entry for deployments behind another proxy).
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
  and styles, in a `<meta>` tag). `script-src` has no `unsafe-inline`; small
  head scripts are static files (`theme-init.js`, `plausible-init.js`). The
  only other origin is the self-hosted Plausible, `https://analytics.trnq.eu`,
  in `script-src` and `connect-src`.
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

## 2026-11-29 — Visual design: "Papyrus" (direction A), light and dark

- **Direction A, "Papyrus"**, chosen by the owner from three proposals
  (design canvas: Alphameros — design directions). Ink on a fragment: warm
  paper ground, sepia accent, serif Greek, phrases shown as "fragments"
  (`fr. <lesson>.<exercise>`), sheet-shaped panels.
- **Tokens** live in `src/styles/global.css` as CSS custom properties, one set
  per theme. `src/styles/contrast.test.ts` reads them and fails CI if any text
  colour drops below 4.5:1 on any ground (or the two dark copies diverge).
- **Dark mode** ("by lamplight"): follows `prefers-color-scheme` by default;
  the Account page offers System / Light / Dark (an ARIA radio group with arrow
  keys). The choice is stored in `localStorage` (`alphameros-theme`) on this
  device only, never sent to the server, and disclosed in the privacy policy.
  It is applied before first paint by `public/theme-init.js`, a tiny
  render-blocking script. It is a static file, not inline, because Astro's CSP
  does not hash `is:inline` scripts.
- **No inline `style` attributes in `.astro` pages**: the CSP blocks them
  (React-set styles go through the DOM and are allowed). An e2e test visits
  every page in both themes and fails on any CSP violation.
- **Fonts self-hosted** in `public/fonts` (Noto Serif for Greek and
  transliteration, Inter for UI; SIL OFL 1.1; latin, latin-ext, greek,
  greek-ext subsets, ~540 KB total, only the needed subsets load). No requests
  to Google or any third party.
- **Navigation**: top bar on wide screens, bottom tab bar on phones; hidden
  during a lesson (a close button leads back).
- **Not yet**: visual fading of words (letters dropping, shadow state) is
  Phase 2. The canvas's token board defines the five stages to implement.

## 2026-12-02 — Italian version (owner request)

- **Two languages, English and Italian**, with an EN · IT switch in the header
  that leads to the same page in the other language. This extends SPEC §1
  ("UI in English"): code, docs and commits stay in English.
- **URLs**: English stays at the root (`/learn/`), Italian lives under `/it/`
  (`/it/learn/`). The language is part of the URL only: nothing is stored, no
  cookie, no redirect based on the browser language (links stay shareable and
  crawlable; `hreflang` alternates are in every page head). _Superseded in
  part on 2026-12-17: Italian browsers are now sent to /it/ on arrival._ Lesson slugs are
  the same in both languages.
- **Pages**: one view per page in `src/views/` takes a `locale`; the route
  files in `src/pages/` and `src/pages/it/` are one-line wrappers. The privacy
  policy is written separately per language (legal prose, not UI strings).
- **UI text** lives in `src/lib/i18n/messages.ts`; the Italian dictionary has
  the type of the English one, so a missing key fails the typecheck. Islands
  get `locale` as a prop.
- **Course content** stays English in `/content`; translations live in
  `/content/i18n/it/` and hold only the text, keyed by id (letter sounds,
  glosses, lesson titles/objectives, exercise prompts, and answers when they
  are meanings). Readings and letter answers are language-neutral and must not
  be translated. `validate:content` (and a unit test) fail on a missing or
  unknown translation. Progress is per item, so it is shared by both languages.
- **Sign-in email** is written in the language of the page that asked for it,
  read from the magic link's `callbackURL` (`/it/learn/` → Italian), and the
  link brings the learner back to that language.

## 2026-12-02 — Email provider: Resend, over SMTP

- **Resend** sends the sign-in emails (the owner already uses it for MultivRSS).
  It is used through its SMTP interface (`smtps://resend:<API key>@smtp.resend.com:465`),
  so no new dependency: `MAILER=smtp` with the existing nodemailer transport.
- Sender `Alphameros <no-reply@undurable.com>`; the domain is verified in
  Resend (SPF and DKIM on the `send` subdomain and `resend._domainkey`), with
  the EU sending region where available. A dedicated, sending-only API key for
  Alphameros, separate from MultivRSS.
- Resend, Inc. is a US processor (sign-in emails only: address and link), named
  in the privacy policy with the SCC basis of its DPA. The owner accepts the DPA.
- Test deployments can run without email (`ALLOW_CONSOLE_MAILER=true`: links
  only in the server log).

## 2026-12-03 — Deploy behind an existing reverse proxy

- **The production server already runs Nginx** (with certbot) on 80/443 for
  other sites, so `deploy.sh` gained a proxy mode (`BEHIND_PROXY=1` on the
  first deploy, then remembered in the server's `.env`): Caddy listens on
  `127.0.0.1:8090` in plain HTTP and Nginx does HTTPS. The 443 mapping moved
  to `deploy/docker-compose.tls.yml`, added only when Caddy does HTTPS itself.
  Nginx template: `deploy/nginx/alphameros.conf`.
- **Client address through two proxies**: Better Auth accepts an
  `X-Forwarded-For` with exactly one address. Caddy now has
  `trusted_proxies` (`TRUSTED_PROXIES`, default `127.0.0.1/32`, i.e. nobody;
  `private_ranges` behind Nginx) with strict right-to-left parsing, and sends
  the API `X-Forwarded-For: {client_ip}`. Without this every learner would
  share one sign-in rate-limit bucket, or the limit could be dodged.
- **Fixed**: `deploy.sh --check` exited silently when the domain did not
  resolve yet (`getent` failing under `pipefail`) instead of warning.

## 2026-12-03 — Curriculum: own sequence up to Attic prose

- **Goal: reading Attic prose** (Xenophon, Lysias, Plato) with a dictionary,
  with short bridges to Homer and the Koine. Answers SPEC §9.3.
- **Own sequence**, in the topic order common to inductive textbooks
  (_Athenaze_, JACT), with all sentences, stories and explanations written for
  Alphameros. Eight stages, about 170 lessons and 1,500 lemmas, chosen by
  frequency. Plan, lesson anatomy and workflow: `docs/curriculum.md`.
- **New exercise types and a `pattern` item type are proposals** in that
  document; each needs separate approval before it is built. Stages 0–1 can be
  written with the current types.

## 2026-12-05 — Backups: restic to Cloudflare R2

- **Destination: Cloudflare R2**, the account already used for the MultivRSS
  backups, in a separate bucket with its own token (read/write on that bucket
  only).
- **restic** rather than the AWS CLI used by MultivRSS: it encrypts (SPEC §3
  requires encrypted backups), deduplicates, and applies the 7 daily / 4
  weekly / 6 monthly retention itself. A new package on the server, not an
  npm dependency.
- **Snapshot with `VACUUM INTO`** from inside the API container
  (`api/db/snapshot.ts`), checked (`integrity_check` and the core tables)
  before upload and after download. Streamed to restic: nothing unencrypted
  on the host.
- **Restore keeps the replaced database** in the volume (`pre-restore-<time>/`)
  and has a drill mode that never touches the live database.
- **Server hardening stays a manual checklist** (`docs/deploy.md`), verified
  read-only by `deploy.sh --check`: the server also hosts other sites, so no
  script changes its SSH, firewall or packages.

## 2026-12-05 — Lessons rendered at build time

- **The lesson list and the lesson player are hydrated (`client:load`)**
  instead of `client:only`: the HTML of `/learn/` has a real link to every
  lesson, and each lesson page has its title, objectives, letters and words.
  Exercises stay client-side.
- **Lesson intro screen**: the player opens on "you will meet" (objectives,
  then the items with transliteration and meaning) and starts on a button.
  It is the content search engines index, and a short preview for learners.
- **`useSnapshot()`** (`src/components/learner.ts`) touches the browser only
  in an effect, so the first render is the same on the server and the
  client (no learner state). Side effect: a returning learner sees the
  neutral lesson list for a moment before their progress appears.
- Covered by a Playwright test with JavaScript disabled; the all-pages test
  fails on any hydration error.

## 2026-12-08 — Redoing mistakes

- **The end of a lesson offers the exercises answered wrong** (any item of
  the exercise missed), in lesson order, as many rounds as needed. An exercise
  leaves the list when it is redone without a mistake.
- **Redone answers are recorded as ordinary reviews**, like an item that comes
  back later in the same lesson. The score on the end screen stays the one of
  the first pass.

## 2026-12-08 — Story, names and Attic spelling

- **The continuous story is the copyist's** (Athens, 4th century BC), with
  the names Μνησίθεος (copyist), Θεόδωρος (teacher), Καλλίας (merchant) and
  Μυρρίνη (priestess). Details and reasons: `docs/curriculum.md` §5.
- **Attic ττ, not σσ**: θάλαττα and γλῶττα replace θάλασσα and γλῶσσα in
  lessons 003 and 006; the σσ spelling stays on the lemma as a variant form.
  The lemma ids (`thalassa`, `glossa`) are unchanged, so no learner progress
  is lost.

## 2026-12-09 — Phase 2: fading, review, receding transliteration

- **Fading render** (`src/lib/decay/fade.ts`): the five stages of the design
  canvas's token board, thresholds in `FADE` (`config.ts`): whole ≥ 70%, pale
  letters 40–70%, lost letters 15–40%, a few strokes 5–15%, shadow below 5%.
  Letters fade in a fixed order per item (FNV-1a + mulberry32, seeded by the
  item key), one grapheme at a time; at least one letter survives until the
  shadow. Shown in the word list; touch and hold (or Enter) reads the word
  whole, and screen readers always get it. SPEC's "letters, then syllables"
  is simplified to letters: the design has no syllable stage, so
  `syllabify` stays unwritten.
- **Review sessions** (`src/lib/srs/review.ts`, `/review/`): the ten faintest
  items below 70% (see below), one exercise each (meaning for words, sound for letters,
  distractors from the course, same part of speech first), played by the
  lesson player in a review mode. Built once per visit, so answering does not
  reshuffle the session.
- **Receding transliteration** (`src/lib/content/scaffold.ts`), outside
  exercises only (owner's choice; in exercises it stays hidden until asked):
  in lesson intros and the word list a word's transliteration is shown while
  any of its letters is below 70% (`SCAFFOLD.translitKnown`), otherwise a
  small lacuna reveals it on request. With no learner state (first visit,
  server render) it is shown.

## 2026-12-10 — Vitality in words, not percentages (owner request)

- **The word list no longer shows a percentage.** Vitality is an internal
  number; a learner reads a state and a time instead. States follow the
  fading bands (`vitalityState` in `fade.ts`): vivid ≥ 70%, fading 40–70%,
  faint 15–40%, almost gone below. The time is "starts fading in …" for a
  vivid word (`fadesAt` in `model.ts`: lastSeen + τ · ln(v0 / threshold)) and
  "reviewed …" otherwise, via `Intl.RelativeTimeFormat` (`src/lib/i18n/time.ts`).
- **One fading threshold**: `FADING = FADE.pale` (70%) for the lesson list
  banner, the word list filter and review sessions, so a word counts as
  fading exactly when it starts to pale on screen (it was 60%).

## 2026-12-10 — Progressive web app

- **Hand-written service worker, no dependency**: `src/pwa/sw.js` is a
  template; `src/pwa/integration.mjs` (an Astro integration) writes
  `dist/sw.js` after the build, with a version hashed from the whole build
  and the precache list (scripts, styles, fonts, icons, manifests, and the
  home, lessons, words, review and account pages in both languages, ~1 MB).
- **Strategies**: pages network first (always fresh online; any page opened
  once opens offline, lesson pages included); assets cache first; `/api/`
  never touched (the learner client's outbox already keeps answers offline).
  A page never opened gets a short "you are offline" page. Caches are per
  release; old ones are deleted when a new release activates.
- **Updates never interrupt a lesson**: a new release waits; a notice offers
  "Reload", and only that click makes it take over.
- **Offline notice**: a banner at the top of the page while offline. It does
  not count pending answers: a guest's answers stay local until sign-up, so a
  count would mislead.
- **Manifests per language** (`/manifest.json`, `/it/manifest.json`) with
  start URLs `/learn/` and `/it/learn/`; icons rendered from the favicon
  design by `scripts/make-icons.mjs` (Playwright's Chromium, Noto Serif α).
- **No push notifications** (roadmap §3): they need Web Push keys and policy
  text, and would sit badly with "no guilt". Not decided yet.
- Caddy sends `Cache-Control: no-cache` for `sw.js` and the manifests; CSP
  gains `worker-src 'self'` and `manifest-src 'self'`.

## 2026-12-16 — The oracle game

- **A game in the review, not a new reward loop**: the oracle of Trophonius
  (`docs/oracle.md`) sends cipher tablets solved with the Greek already
  taught. No streaks, lives, timers or scores; clues are free; nothing is lost.
- **Progress as an `oracle` item**: a solved step is a correct review of
  `oracle:<step id>`. No SQL migration (as for `pattern`); the API accepts
  only step ids from `content/oracle/oracle.yaml`. Oracle items are excluded
  from review sessions and fading counts.
- **Only interpreting counts for spaced repetition**: deciphering is a
  puzzle, not recall. The optional "what does it say?" question records its
  lemmas like any exercise.
- **One path**: tablets in order, each opening when its lesson is complete;
  an act's finale gates the next act. Acts follow the course in chambers;
  v1 has two (lessons 1–12).
- **Ciphers computed from ids**, so content stays plain Greek and the same
  tablet looks the same on every device.
- **Offerings are text only** in v1 (name, Greek name, a note citing the
  source where there is one); images would need licensed assets.

## 2026-12-17 — Language from the browser (owner request)

- **Italian browsers get the Italian site**, everyone else English. Revises
  the 2026-12-02 "no redirect" rule. `public/locale-init.js`, first in the
  `<head>` (static file, so no CSP hash; before paint, so no English flash),
  sends an English page to the same page under `/it/` when the visitor chose
  Italian with the switch, or made no choice and the browser's **first**
  preferred language (`navigator.languages[0]`) is Italian.
- **Only on arrival, only English → Italian**: moving within the site (a
  same-origin referrer) is never redirected, and `/it/` pages never redirect.
  Crawlers browse in English, so they still reach both languages and the
  `hreflang` alternates stay true; a shared `/it/` link is always honoured.
- **The switch is remembered** in localStorage (`alphameros-locale`), so a
  choice beats the browser and EN does not bounce back to IT. With storage
  blocked there is no redirect at all, for the same reason.
- **Client side, not the server**: the site is static behind Caddy; reading
  `Accept-Language` there would need `Vary` caching and a cookie for the
  choice. The privacy policy mentions the stored choice.

## 2026-12-17 — Lessons fade with their words (owner request)

The course moved too fast: a lesson stayed "done" for ever, and nothing asked
for a review before the next one.

- **A complete lesson fades** in the lesson list with the average vitality of
  its items (`lessonState`, `lessonVitality` in `src/lib/content/view.ts`),
  in the same bands as the words. A fading lesson gets a **Review** button:
  `/review/?lesson=<id>`, a session of that lesson's items only (its weakest
  ones even when none is fading yet). The oracle needs no link of its own:
  its interpret step already records reviews of lesson items.
- **An invitation, never a lock.** The faintest fading lesson
  (`reviewFirst`) is suggested above the lesson list, on the intro of the
  next lesson and on the home page. "Start the lesson" always stays.
- **Reading reinforces letters.** When every answer of an exercise is right,
  each letter already met in the Greek it shows counts as a correct review,
  at most once per lesson or review session (`lettersToReinforce`). So the
  alphabet stays alive by reading words, not by drilling letters; the decay
  model lengthens tau each time, and a second review straight after adds
  almost nothing.
- **Consolidated lessons stop asking.** Once every item of a lesson lasts at
  least `DECAY.consolidatedTau` (30 days) and the lesson has not faded past
  `FADE.lost`, it is shown as consolidated and never suggested for review:
  about four weeks without any practice before it asks again.

## 2026-12-23 — Stage 1 ends with consolidation (owner's decision)

Lesson 024 completes the fourteen stage 1 patterns of curriculum.md §4, but
the stage runs to lesson 030.

- **Lessons 025–027 and 029 consolidate.** No new pattern: frequent words
  from the stage 1 domains not yet covered (household, the body, the gods,
  the time of day), grammar exercises that revisit the stage 1 patterns, and
  the story moving on. Lesson 028 stays a reading/check lesson.
- **Not chosen:** bringing stage 2 patterns forward, or shortening stage 1
  and renumbering.
- **The stage final (030)** is planned with `read-greek` and `fill-ending`,
  since `fill-lacuna` is Phase 3; it is upgraded when that exercise exists.

## 2026-12-30 — The `inflect` exercise

Planned for stage 2 (curriculum.md §7): given a word and a form in words, the
learner types it. The first exercise in which Greek is written, not chosen.

- **Accents and breathings are not asked for**, and the feedback shows them.
  They are hard to type, and the course teaches them for reading. The **iota
  subscript is asked for**: without it χώρα would pass for χώρᾳ.
- **Greek keys on the screen**, so nobody needs a Greek keyboard. The field has
  `inputmode="none"`: on a phone the system keyboard would cover the keys, and
  most learners have no Greek one installed. A physical Greek keyboard works.
- **Latin letters are not converted**: the transliteration does not map back to
  one Greek spelling. The answer can be checked only once it is one Greek word.

## 2026-12-30 — Optional practices

Asked by the owner whether the earlier topics need more exercises. Counting
them showed that the patterns come back often in the readings, but mostly to
be recognised: few exercises asked for a form, and none asked to write a verb.

- **Six practices**, on nominative and accusative, the present and εἰμί, the
  genitive, the dative, the prepositions, the pronouns: new sentences and many
  `inflect` exercises, no new words or rules. Not one for every pattern: the
  story would slow down, and reviews already bring back what fades.
- **Optional and without a number.** A practice names the lesson it comes
  `after`; it is listed under it and offered at its end. Lesson numbers,
  stages, addresses and the learner's place in the course do not change, and a
  practice never counts as the next lesson. Its answers feed the memory of the
  words and patterns as usual.
- **Only what has been taught.** `validate:content` rejects a word or pattern
  from a later lesson.
- **Not chosen:** numbered lessons, which would renumber everything after
  them; adding exercises to the existing lessons, already at 17 to 21.

## 2026-12-31 — The oracle becomes a story with choices (owner's decision)

Replaces the ciphers of 2026-12-16. The owner found them too hard, unclear and
not engaging; the causes were that most tablets asked to break a cipher rather
than to read Greek, that four puzzle types each had their own rules, and that
no choice ever mattered.

- **One rule:** read an easy Greek sentence, do what it says. A wrong choice is
  a detour with its own small scene, then the deciding word is explained.
- **Choices matter:** each chapter ends with a question answered in Greek; no
  answer is wrong, and the answer decides the ending and its gift.
- **A chapter every two lessons** (six for lessons 1–12), instead of one tablet
  per lesson and a finale per act.
- **Reading counts for review**, on the first choice only: words read without
  help are correct, the deciding word is incorrect after a wrong choice.
- **Progress starts again.** Steps of the old game (`oracle:vestibule-…`,
  `oracle:descent-…`) stay in learners' data but are no longer shown; new ones
  are keyed by ending, so no migration is needed.
- **Drawings in inline SVG** after black-figure vases, composed in the content
  from named figures: no licensed images, and they work offline.

## 2027-01-01 — Theory to open on request

The owner found the grammar explained too quickly: a few lines over a table.

- **Longer explanations, closed by default**, with worked examples: under the
  table on the lesson intro, and behind a **Theory** button during the
  exercises. The lesson is no longer for those who do not open them.
- **Opening it costs nothing**: the answer counts as usual. No guilt (SPEC §2).
  To keep the exercise an exercise, no example is a sentence asked about.
- **Not in reviews**, which ask about the very tables the theory shows.
- **One per pattern, in files of their own** (`content/theory`), so the same
  text serves every lesson and practice that uses the pattern. Written first
  for the patterns of lessons 009–011; the others show their table until then.

## 2027-01-02 — Ancient finds that surface and crumble (owner's idea)

The owner asked for lessons to bring ancient objects and texts to light a bit
at a time, and for forgetting to take them away again.

- **Nothing new to keep.** A find is the visible face of words the app already
  fades: each of its words stands or falls with the vitality of its lemma, with
  the same thresholds. No new learner data, no second thing to look after.
- **Never lost for good.** Reviewing its words (`/review/?find=<id>`) brings a
  find back: a permanent loss would punish those who were away (SPEC §2).
- **Real texts only**, with edition and source. A word the course does not
  teach appears when all the others have, and lasts as they do on average.
- **Amber points on a dark screen** (chosen by the owner among four styles,
  after rejecting soil, gold and marble): drawn by code on a canvas, one point
  cloud per find, every point tied to a letter or to the object. Small, offline,
  no image licenses. The same in the light and dark themes, still for those who
  prefer no motion, and idle when out of view.
- **Reached from Your words** and from the end of a lesson or review; no fifth
  tab while there is one find.
- **Fira Mono** (SIL OFL), self-hosted, for the finds only.
