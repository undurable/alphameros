# The oracle game

A story with choices that runs alongside the course. The learner reads what
the oracle says in easy Greek, and does what it says. The game is offered at
the end of a review session and lives at `/oracle/`.

It keeps the product's principles (SPEC §2): no streaks, no lives, no timers,
no score to lose. Help is free, a wrong choice is a detour and never a loss,
and a chapter once read stays read.

It replaces the first version, a game of ciphers (December 2026), which the
owner found too hard, unclear and not engaging: see decisions.md, 2026-12-31.

## Story

Mnesitheos, the copyist of the course story (curriculum §5), sends the
learner down into the oracle of **Trophonius at Lebadeia**, in Boeotia, to ask
how to save the memory of his old teacher, Theodoros. Pausanias (9.39) tells
how visitors drank from the spring of **Λήθη** (forgetting) and from the spring
of **Μνημοσύνη** (memory). That is the course's own mechanic: words fade unless
you come back to them.

The answer at the end is not a cure: a word lives as long as someone says it.

## How a chapter plays

There is one rule: **read what is written in Greek, and do what it says.**

1. **A sentence and a choice**, twice in each chapter. The sentence uses only
   words the course has taught; tapping a word shows what it means there. The
   options are actions, in the learner's language.
   - The right one goes on, and shows the sentence with its translation.
   - A wrong one leads to a **detour**, a small scene of its own (drawn in the
     dark), then back to the same choice with the word that decides explained.
2. **An open question**, last: the learner answers **in Greek**, and no answer
   is wrong. The answer decides the ending and its **gift**, a votive offering
   (ἀνάθημα) with a note on the real object.

A chapter takes a few minutes and has three endings, so it can be read again
for the other gifts. The oracle's page shows the next chapter, the story so far
(its sentences drawn with `FadingWord`, at the vitality of their faintest word)
and the treasury.

## Chapters

Every chapter opens after a lesson, and after the chapter before it.

| Chapter                | After lesson | The Greek it leans on                    |
| ---------------------- | ------------ | ---------------------------------------- |
| 1. The inn             | 2            | nouns with the article, καί              |
| 2. The crossroads      | 4            | third person in -ει, οὐ                  |
| 3. The two springs     | 6            | adjectives with ἐστίν                    |
| 4. The black river     | 8            | questions, ἀλλά                          |
| 5. The hall of shadows | 10           | who does what: nominative and accusative |
| 6. The goddess         | 12           | the persons of the verb, ἐγώ, σύ, ὑμεῖς  |

Next: a chapter every two lessons from 13 on. Planned for later stages: real
ambiguous oracles, where the choice turns on grammar: Croesus (Herodotus 1.53,
accusative and infinitive, stage 6) and the answer to Chaerephon (Plato,
_Apology_ 21a, stage 7), which closes the course.

## Review

Only the **first** choice after a sentence counts for spaced repetition
(`reviewsFor`):

- right: every word read without help is a correct review;
- wrong: the word that decides is an incorrect one;
- a word the learner looked up says nothing.

The open question records nothing: it has no wrong answer.

## Content

`content/oracle/oracle.yaml` (English, the source) and
`content/i18n/<locale>/oracle.yaml` (the text by chapter and scene; `gloss` and
`options` in the source's order). Schemas: `src/lib/oracle/schemas.ts`.

A scene is one screen. It leads on in exactly one way: `options`, `next`, or
`ending`; or it is a `detour`. `picture` lists drawings by name and place on a
400 × 260 picture, so most new scenes need no new drawing.

`npm run validate:content` checks, among other things:

- every Greek word belongs to a lemma taught by the chapter's lesson or before;
- a sentence has exactly one right option, and the others lead to detours;
- open questions take answers in Greek, none of them wrong;
- every scene is reached, and the story has no loops or dead ends;
- gifts exist, and each is given by one ending;
- chapters open in lesson order.

**Never rename an ending's id**: it keys the learner's progress.

Writing a chapter: keep a scene to two or three short paragraphs; let the
wrong choices be tempting and worth reading; do not let the story give the
answer away before the Greek does. Chapters go through the same philological
review as lessons (curriculum §9).

## Code

- `src/lib/oracle/`: progress and reviews (`chapters.ts`), content checks and
  translation. Pure and tested.
- `src/components/oracle/`: the page, the chapter player and the drawings
  (`drawings.tsx`, inline SVG after black-figure vases). The review shows
  `OracleCallout` when a chapter is open; its link (`/oracle/#play`) opens it
  at once.
- Progress is an `oracle:<ending id>` item with a correct review: no SQL
  migration (`item_type` is plain text), and sync, guest merge, export and
  account deletion work unchanged. A chapter is read once one of its endings
  is. Oracle items never come up in review and are not counted as fading
  (`isTaughtKey`).
