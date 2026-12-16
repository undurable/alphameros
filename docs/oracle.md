# The oracle game

A deciphering game that runs alongside the course. The cipher is Greek
itself: first its letters, then its words, then its sentences. The game is
offered at the end of every review session and lives at `/oracle/`.

It keeps the product's principles (SPEC §2): no streaks, no lives, no timers,
no score to lose. A tablet waits as long as it takes, clues are free and
unlimited, and a solved tablet stays solved.

## Story

Mnesitheos, the copyist of the course story (curriculum §5), goes down into
the oracle of **Trophonius at Lebadeia**, in Boeotia, to ask how to save the
memory of his teacher Theodoros. Pausanias (9.39) tells how visitors drank
first from the spring of **Λήθη** (forgetting), then from the spring of
**Μνημοσύνη** (memory), to remember what they would see below. That is the
course's own mechanic: words fade unless you come back to them.

The oracle answers in tablets. Each tablet read takes him one step deeper.
The answer at the end is not a cure: a word lives as long as someone says it.

## How a step plays

The game is one path: each act's tablets in order, then the act's **finale**.
The first unsolved step is the current one. It opens once the lesson named
by `unlockAfter` is complete (every item met). Everything after it is locked.

1. **Decipher** the tablet: a puzzle, written like an inscription (capitals,
   no accents, words kept apart).
2. **Interpret** (optional): "What does the oracle say?", a `read-greek`
   question. **Only this step counts for review**: decoding a cipher is not
   recalling a meaning.
3. **Reward**: a votive offering (ἀνάθημα) for the treasury, with a short
   note on the real object; one line of story; and a **fragment** (a letter
   or a word) of the act's finale.
4. The **finale** puts the act's fragments together with tiles.

In the treasury, the Greek of solved tablets is drawn with `FadingWord`, at
the vitality of its faintest word: forget the words, and the prophecy fades
too.

## Puzzles

| Type         | What the learner does                                           | Cipher                                                     |
| ------------ | --------------------------------------------------------------- | ---------------------------------------------------------- |
| `transcribe` | Reads a message in their own language, written in Greek letters | `latinToGreek(text)`: Latin sounds to Greek capitals       |
| `shift`      | Turns a cipher wheel back until a known word appears            | every letter moved `shift` places along the 24 letters     |
| `cryptogram` | Finds which letter each symbol stands for, in a known sentence  | a substitution fixed by the tablet id (seeded derangement) |
| `riddle`     | Spells the answer to a riddle with letter tiles                 | none; decoy tiles                                          |
| finale       | Puts the act's fragments in order                               | none                                                       |

A transcribe answer is compared in cipher space (`sameMessage`): the learner
may type the message ("la chiave") or read the tablet letter by letter
("la chiabe"); spaces, punctuation and a silent h do not count.

Ciphers are computed, never written in the content. **Never rename a tablet
id**: it keys the learner's progress and fixes a cryptogram's cipher.

## Acts

| Act              | Lessons | Tablets                                     | Finale                       |
| ---------------- | ------- | ------------------------------------------- | ---------------------------- |
| 1. The vestibule | 1–8     | transcribe, shift, riddle; letter fragments | ΛΗΘΗ ΜΝΗΜΗ (the two springs) |
| 2. The descent   | 9–12    | cryptogram, riddle, shift; word fragments   | ἡ θεὰ μνήμην πέμπει          |

Later acts follow the course, one chamber per group of lessons. Planned:
the scytale (a transposition: wind a strip round a rod of the right
thickness) from stage 3, and real ambiguous oracles where the answer turns
on grammar: Croesus (Herodotus 1.53, accusative and infinitive, stage 6) and
the answer to Chaerephon (Plato, _Apology_ 21a, stage 7), which closes the
course with the teacher's last memory.

## Content

`content/oracle/oracle.yaml` (English, the source) and
`content/i18n/<locale>/oracle.yaml` (translatable text by id; transcribe
messages are written anew in each language, so they read well in Greek
letters). Schemas: `src/lib/oracle/schemas.ts`. `npm run validate:content`
checks, among other things:

- every lemma a tablet relies on (`itemRefs`, `interpret.itemRefs`) is taught
  by its `unlockAfter` lesson or before;
- the path opens in lesson order;
- an act's fragments make its finale exactly (letters or words);
- cryptogram given letters and riddle decoys are Greek capitals, and given
  letters occur in the text;
- offerings exist and are given once.

Tablets go through the same philological review as lessons (curriculum §9).

## Code

- `src/lib/oracle/`: ciphers, puzzles and checks, the path (`steps.ts`),
  content checks and translation. Pure and tested.
- `src/components/oracle/`: the page, the step player and one component per
  puzzle. The review shows `OracleCallout` when a step is open; its link
  (`/oracle/#play`) opens that step at once.
- Progress is an `oracle:<step id>` item with a correct review: no SQL
  migration (`item_type` is plain text), and sync, guest merge, export and
  account deletion work unchanged. Oracle items never come up in review and
  are not counted as fading (`isTaughtKey`).
