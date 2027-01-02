# Roadmap

What comes after Phase 1, in order. It joins the product phases of
[SPEC.md](../SPEC.md) §7, the content plan of [curriculum.md](curriculum.md),
and two additions: an installable **progressive web app** and **audio** of the
Greek. Each step still needs the owner's go-ahead, and new dependencies need
approval (SPEC §3).

## Where we are (December 2026)

- **Done:** steps 0–5 below. Phase 0, Phase 1 and Phase 2 (alphabet,
  accounts, sync, decay model, fading, review sessions, transliteration
  fading), Papyrus design, dark mode, English and Italian (Italian browsers
  arrive on the Italian site), deploy scripts with backups and hardening,
  SEO basics, lessons rendered on the server, answer sounds, installable
  offline PWA, privacy-friendly analytics. Content model v2: lemma fields,
  `pattern` items, `parse`, `fill-ending` and `inflect` exercises.
- **Pacing:** lessons fade with their words and suggest a review of the
  faintest one before going on (never a lock); reading Greek reinforces the
  letters it is written with; lessons whose items all last 30 days are
  consolidated and stop asking (decisions.md, 2026-12-17).
- **Oracle game (7b):** a story with choices, chapters 1–6, for lessons 1–12.
- **Now:** stages 1 and 2 are written (lessons 009–052; 035, 040, 045 and 050
  are reading/check lessons, 030 and 052 stage finals). Lessons 011–052 are
  drafts waiting for philological review, like the six optional practices
  (after lessons 011, 014, 017, 037 and 039). Next: stage 3, lessons 053–076.
- **Paused:** audio (step 7), by the owner's decision (2026-12-17).
  `ipa.ts` (English Erasmian) is on main; the eSpeak NG prototype is on the
  branch `feat/audio-prototype`. One English-Erasmian convention for both
  languages when it resumes.
- **Not yet:** stage 3, oracle chapters after lesson 12, fragments, shared
  lexicon.

## Overview

| #   | Step                                | Contents                                                                | Size              |
| --- | ----------------------------------- | ----------------------------------------------------------------------- | ----------------- |
| 0   | **Ready for real learners**         | Backups with a tested restore, server hardening, monitoring             | 1 week            |
| 1   | **Lessons rendered on the server**  | Lesson list and lesson intros in the HTML, for search engines           | 3 days            |
| 2   | **Content pilot**                   | Lessons 007–010; finish stage 0                                         | 2 weeks           |
| 3   | **Phase 2: the fading**             | Fading render, review session, transliteration fading                   | 3 weeks           |
| 4   | **PWA**                             | Installable app, offline lessons and reviews                            | 1 week            |
| 5   | **Content model v2**                | Lemma fields, `pattern` items, `parse`, `fill-ending`                   | 2 weeks           |
| 6   | **Stage 1 content**                 | Lessons 11–30 (~190 lemmas)                                             | 2 months          |
| 7   | **Audio, first version**            | Pronunciation of letters, lemmas and sentences, generated at build time | 3 weeks           |
| 8   | **Phase 3: fragments and readings** | `fill-lacuna`, fragment viewer, `reading` type; stage 2 content         | 1 month + content |
| 9   | **Phase 4: shared lexicon**         | Community vitality, moderation, rate limiting                           | 3 weeks           |
| 10  | **Stages 3–7 and recorded audio**   | ~2 months of content per stage; a human voice for the core vocabulary   | 12+ months        |

Sizes are rough and assume one developer and part-time editorial work.
Content (steps 6, 8, 10) runs in parallel with development once step 5 is done.

## 0. Ready for real learners

Required by SPEC §3 before anyone signs up for real.

- Nightly consistent SQLite backup, encrypted, copied off the server; restore
  tested once and documented in `deploy.md`.
- Unattended security updates, firewall, no root SSH, fail2ban.
- A health check watched from outside (uptime), and disk space alerts.

## 1. Lessons rendered on the server

Today the lesson list (`LessonList`) and the lesson player (`LessonPlayer`)
are `client:only` islands: the HTML of `/learn/` and of each lesson holds only
a hidden heading, so search engines see almost nothing until they run the
JavaScript, and the lesson list has no plain links to the lessons. The SEO
basics (sitemap, canonical, descriptions, JSON-LD) are in place since
December 2026; this step gives them content to point at.

- **Lesson list in the HTML.** Render `LessonList` at build time with no
  learner state (title, objectives, letter and word counts, a real `<a>` to
  each lesson), then hydrate it (`client:load`) to add progress and vitality.
  It already renders a neutral state when there is no snapshot, so the first
  client render matches the server one; check for hydration mismatches.
- **Lesson intro in the HTML.** Each lesson page shows, before the player
  starts: the visible title, the objectives, and the letters and words it
  introduces (Greek, transliteration, gloss). This is the lesson's
  "you will meet" screen and works without JavaScript; the player takes over
  on "Start". The exercises themselves stay client-side.
- **Not indexed**: account and "your words" stay `noindex`, as now.
- **Option, to decide**: public pages per word (`/words/logos/`, with
  meaning, transliteration, lessons where it appears and, later, community
  vitality from step 9). They would match searches like "λόγος meaning" and
  feed the shared lexicon, but they add hundreds of pages to maintain and
  translate. Decide after the lessons are indexed.
- **Tests**: a Playwright check with JavaScript disabled: `/learn/` links
  every lesson, a lesson page shows its title, objectives and words; with
  JavaScript, no hydration warnings in the console. Search Console's URL
  inspection to confirm what Google renders.

## 2. Content pilot

- Lessons 007 _Breathings and diphthongs_ and 008 _Accents and punctuation_
  close stage 0. Lessons 009–010 test the lesson anatomy of
  [curriculum.md](curriculum.md) §3 with the current exercise types.
- Settle the open questions of curriculum.md §10 that affect writing:
  θάλασσα or θάλαττα, the story premise, the DCC vocabulary license.

## 3. Phase 2: the fading

As in SPEC §7: fading render (letters drop, shadow state), tap-to-reveal,
a review session that puts low-vitality items first, transliteration that
fades with letter vitality. Reduced motion and accessibility checks.
This is what makes the spaced repetition of the curriculum work, so it comes
before most new content.

## 4. Progressive web app

**Feasible and small.** SPEC §2 already allows it ("offline use is a bonus").
Much of the work exists: the client keeps an IndexedDB cache and an outbox of
review events (`src/lib/sync`), so reviews made offline already reach the
server when the connection returns.

- **Web app manifest**: name, icons (from the favicon), Papyrus theme
  colours for light and dark, `display: standalone`, start URL by language
  (`/` and `/it/`).
- **Service worker**, hand-written (about 100 lines, no dependency):
  - precache the app shell (HTML, CSS, JS, fonts) at each release, with a
    versioned cache name;
  - cache lesson pages and, later, audio files the first time they are opened
    ("stale while revalidate"), so lessons already seen work offline;
  - never cache API responses for auth or account pages.
- **Updates**: when a new version is waiting, a quiet "New version: reload"
  notice; no forced reload in the middle of a lesson.
- **Offline state**: a small indicator; the review outbox shows how many
  events are waiting to sync.
- **Security**: the service worker is same-origin and needs no change to the
  CSP for scripts; add `worker-src 'self'` and `manifest-src 'self'`.
  The e2e CSP checks cover it.
- **Tests**: Playwright with the browser offline: open a lesson already seen,
  answer, go online, check that the events reached the server.
- **Not in this step**: push notifications. They need Web Push keys, a
  subscription store and privacy-policy text, and they conflict with the "no
  guilt" principle unless they are strictly opt-in and gentle (for example
  "3 words are fading"). Decide later.

## 5. Content model v2

The extensions proposed in curriculum.md §7, in this order: lemma fields
(`genitive`, `gender`, `principalParts`, `derivatives`, `freqRank`, `stage`),
then the `pattern` item type with `content/patterns/`, then the `parse` and
`fill-ending` exercises. Adding `pattern` to `review_events` and
`learner_items` needed no SQL migration: `item_type` is plain text in SQLite,
and the allowed values are checked by the API. Existing lessons keep working
unchanged.

## 6. Stage 1 content

Lessons 9–30, about 190 new lemmas, the first story chapters, Italian
translations, philological review; released together as one stage.

Written so far: 009 the copyist (nominative and accusative), 010 the merchant
(second declension), 011 the priestess (first declension), 012 the present,
all persons, 013 the letter (reading/check), 014 who are you? (εἰμί and the
predicate nominative), 015 the doctor (genitive and dative), 016 the ship
(the neuter in -ον), 017 in the agora (the full article), 018 reading aloud
(reading/check), 019 the young soldier (the masculine in -ης / -ας), 020 not
a stranger (negation), 021 war has come (postpositive particles), 022 open
the door! (imperative and vocative), 023 read on! (reading/check), 024 the
messenger (the infinitive as a set phrase). That completes the stage 1
patterns. Lessons 025–027 and 029 consolidate (owner's decision,
2026-12-23): no new pattern, frequent words from the stage 1 domains still
missing, heavy reuse of the 14 patterns: 025 evening at home, 026 the wound,
027 in the country, 029 the old book. 028 the unfinished story is a
reading/check lesson, and 030 the treasure is the stage final: an Aesop fable,
adapted (Halm 98), whose gaps are `fill-ending` exercises until `fill-lacuna`
exists. The stage is written; what is left is the philological review of
011–030.

## 7. Audio

**Paused by the owner (2026-12-17).** What is below stays the plan for when
it resumes; the prototype is on the branch `feat/audio-prototype`.

### Is it possible?

**Yes, with one condition: no ready-made voice reads Ancient Greek
correctly.** Modern Greek voices (in browsers and cloud services) read
polytonic text with modern pronunciation: η, ι, υ, ει, οι all become "i", β is
"v", and the pitch accent becomes stress. That contradicts what the course
teaches. So the browser's `speechSynthesis` is ruled out.

What works is to control the sounds ourselves:

1. **Greek → IPA, by rule.** Erasmian pronunciation is a set of rules, like
   the transliteration we already have. A pure function
   `src/lib/greek/ipa.ts` turns normalized Greek into phonemes, tested like
   `transliterate`. Example: λόγος → /ˈlo.ɡos/.
2. **Phonemes → audio, generated at build time**, not in the browser:
   - _Prototype_: **eSpeak NG**, open source (GPL, used only as an offline
     tool, not shipped), which takes phonemes directly and even has an
     Ancient Greek voice (`grc`). It is robotic but clear, good enough to
     check the pipeline and for single letters.
   - _Better quality_: an open-source neural voice that accepts phoneme
     input (e.g. Piper), run locally. Each voice has its own license, to be
     checked before use.
   - Cloud TTS services that accept IPA through SSML would also work, but they
     add a vendor and a cost; not needed.
3. **Static files**: one Opus file per text, named by a hash of the text and
   the voice, under `/audio/`. Generated by a script (`npm run audio:build`)
   that only renders what changed. Served by Caddy like any static file:
   no third-party requests at runtime, so nothing changes for privacy.
4. **Human recordings later** (step 10) for the alphabet, the ~500 core lemmas
   and the story readings. They replace the generated file for the same text;
   the rest stays synthetic. That needs a speaker trained in the chosen
   pronunciation and a recording license (CC BY-SA, like the content).

**Size**: about 1,500 lemmas × ~8 KB plus ~3,000 sentences × ~25 KB ≈ 90 MB in
total, loaded lesson by lesson and cached by the PWA. Fine for the VPS.

### Decisions needed first (SPEC §9.4)

- **Which Erasmian.** Audio makes the choice concrete. `pronunciation.md`
  describes the English school tradition (θ as in _thin_, χ as in _loch_).
  The Italian school reads θ as t and χ as k, with other small differences.
  Options: one shared convention for both languages (simpler), or a voice per
  language (closer to what each learner hears at school).
- **Pitch accent.** Erasmian reads the accent as stress. Reconstructed Attic
  pronunciation, with pitch, could be a second, optional voice later.

### What learners get

- A play button on letters, lemmas and Greek sentences (also in the word
  list), always optional, with the text visible.
- A new exercise, `listen`: hear a word or sentence, choose or type what was
  said. Dictation comes later, once the audio is good enough to be fair.
- The audio follows the fading: at low vitality the sound plays fully even
  when letters are missing, as a hint.
- Accessibility: never autoplay; a global audio on/off setting; works with
  reduced motion.

### Order of work

1. Decide the convention; write `ipa.ts` with tests.
2. Prototype with eSpeak NG on the alphabet and stage 0 lemmas; listen with a
   Greek teacher.
3. If the result is acceptable, a neural voice; script with cache; play
   buttons.
4. `listen` exercise.
5. Human recordings for the core (step 10).

## 7b. The oracle game

Done for lessons 1–12 (December 2026): a story with choices offered after
review, with its own page; see [oracle.md](oracle.md). It replaced a first
version made of ciphers. Next: a chapter every two lessons from lesson 13, and
real oracles at stages 6–7. Each chapter needs the same philological review as
the lessons.

## 7c. Ancient finds

Started January 2027 with one find, the gold tablet of Petelia (lessons 2–7).
Next, once their texts are checked against an edition: the ostracon of
Themistocles, the cup of Nestor, the Seikilos stele, the base of Phrasikleia;
then the most faded find on the home page, in place of another invitation to
review, not on top of it.

## 8. Phase 3: fragments and readings

As in SPEC §7: `fill-lacuna`, the fragment viewer with gloss popups, 10–15
public-domain fragments with verified licenses. Add the `reading` content
type from curriculum.md §7, which reuses the same viewer. Stage 2 content.

The stage 2 lessons, all written, with the exercise types that exist: 031 the
workshop (adjectives in -ος, -η/-α, -ον), 032 the rich stranger (attributive
and predicate position), 033 the wise barbarian (two-ending adjectives), 034 to
the ship (ἐν, εἰς, ἐκ, ἀπό, σύν, πρό), 035 the first book (reading/check), 036
through the gate (διά, κατά, μετά, ὑπέρ), 037 the stranger's table (παρά, πρός,
ἐπί, ὑπό, περί), 038 you and I (personal pronouns, possessives), 039 the same
letters (αὐτός), 040 the decision (reading/check), 041 the wrong wind (deponent verbs), 042 a
day of waiting (the middle), 043 the thief (the passive, ὑπό and the dative of
means), 044 long ago (the imperfect active), 045 the little thief
(reading/check), 046 the teacher's teacher (the temporal augment), 047 the
empty island (the imperfect of εἰμί), 048 anger and joy (the imperfect in
-όμην), 049 the chest (the augment in compounds), 050 the last evening
(reading/check), 051 do not go (aspect: what the imperfect shows), 052 the
lioness and the fox (stage final: an Aesop fable in the original).

## 9. Phase 4: shared lexicon

As in SPEC §7: a scheduled job computes community vitality; a public
read-only endpoint; community vitality shown on each word; owner
moderation, rate limiting, abuse protection. This makes most sense once
there are enough learners, which is why it comes after the content and the
PWA.

## 10. Stages 3–7 and recorded audio

About two months of editorial work per stage (curriculum.md §8), released a
stage at a time, each with its story chapters and final reading. The
`principal-parts` exercise arrives before stage 4 (`inflect` is built). Human
recordings replace the synthetic voice for the core vocabulary and the
readings.
