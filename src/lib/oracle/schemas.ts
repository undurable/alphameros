/**
 * Zod schemas for the oracle game's content, content/oracle/oracle.yaml
 * (docs/oracle.md). Like the course, the English file is the source and
 * content/i18n/<locale>/oracle.yaml holds only the translatable text.
 */
import { z } from 'zod';
import { Greek, Id, ItemRef, type Exercise } from '../content/schemas.ts';

const Text = z.string().min(1);

/** A message in the learner's language, written in Greek letters: read it back. */
const Transcribe = z.strictObject({
  type: z.literal('transcribe'),
  prompt: Text,
  /** The message, in Latin letters; the tablet shows it in Greek ones (latinToGreek). */
  text: Text,
});

/** A known Greek word with every letter moved `shift` places along the alphabet: turn the wheel back. */
const Shift = z.strictObject({
  type: z.literal('shift'),
  prompt: Text,
  word: Greek,
  shift: z.number().int().min(1).max(23),
});

/** A known Greek sentence, each letter replaced by another (fixed by the tablet id): find the letters. */
const Cryptogram = z.strictObject({
  type: z.literal('cryptogram'),
  prompt: Text,
  text: Greek,
  /** Plain letters given from the start, as capitals: the way in. */
  given: z.array(z.string().length(1)).default([]),
});

/** A riddle whose answer is a known word, spelled with letter tiles. */
const Riddle = z.strictObject({
  type: z.literal('riddle'),
  prompt: Text,
  /** The riddle itself, in Greek, when there is one; otherwise the prompt says it all. */
  clue: Greek.optional(),
  answer: Greek,
  /** Extra tiles that are not in the answer, as capitals. */
  decoys: z.array(z.string().length(1)).default([]),
});

export const Puzzle = z.discriminatedUnion('type', [Transcribe, Shift, Cryptogram, Riddle]);
export type Puzzle = z.infer<typeof Puzzle>;
export type PuzzleType = Puzzle['type'];

/**
 * "What does the oracle say?": the step that counts for review. The same
 * shape as a read-greek exercise, so the lesson player's component plays it.
 */
const Interpret = z.object({
  id: Id,
  type: z.literal('read-greek'),
  prompt: Text,
  greek: Greek,
  answers: z.array(Text).min(1),
  distractors: z.array(Text).default([]),
  itemRefs: z.array(ItemRef).min(1),
});
export type Interpret = Extract<Exercise, { type: 'read-greek' }>;

export const Tablet = z.strictObject({
  id: Id,
  order: z.number().int().positive(),
  act: Id,
  /** The lesson that must be complete before the tablet opens. */
  unlockAfter: Id,
  title: Text,
  puzzle: Puzzle,
  interpret: Interpret.optional(),
  /** Lemmas the tablet relies on beyond `interpret`; checked against unlockAfter. */
  itemRefs: z.array(ItemRef).default([]),
  /** What the tablet says once read: one or two lines of the story. */
  story: Text,
  reward: z.strictObject({
    offering: Id,
    /** A letter or a word of the act's final prophecy, as capitals. */
    fragment: z.string().min(1),
  }),
});
export type Tablet = z.infer<typeof Tablet>;

/** The act's last step: put the fragments together. */
export const Finale = z.strictObject({
  id: Id,
  prompt: Text,
  /** The words the fragments make, in order (Greek, with accents: shown once solved). */
  answer: z.array(Greek).min(1),
  story: Text,
});
export type Finale = z.infer<typeof Finale>;

export const Act = z.strictObject({
  id: Id,
  number: z.number().int().positive(),
  title: Text,
  intro: Text,
  /** Missing while the act's tablets are still being written. */
  finale: Finale.optional(),
});
export type Act = z.infer<typeof Act>;

/** A votive offering (ἀνάθημα) in the sanctuary's treasury: the reward for a tablet. */
export const Offering = z.strictObject({
  id: Id,
  name: Text,
  /** Greek name of the object, when it has a simple one. */
  greek: Greek.optional(),
  /** Two lines on the real object. */
  note: Text,
});
export type Offering = z.infer<typeof Offering>;

export const OracleFile = z.strictObject({
  acts: z.array(Act).min(1),
  offerings: z.array(Offering).default([]),
  tablets: z.array(Tablet).default([]),
});
export type Oracle = z.infer<typeof OracleFile>;

export const EMPTY_ORACLE: Oracle = { acts: [], offerings: [], tablets: [] };

/** content/i18n/<locale>/oracle.yaml: the translatable text, by id. */
const InterpretTranslation = z.strictObject({
  prompt: Text,
  answers: z.array(Text).min(1).optional(),
  distractors: z.array(Text).optional(),
});
export const OracleTranslation = z.strictObject({
  acts: z.record(
    Id,
    z.strictObject({
      title: Text,
      intro: Text,
      finale: z.strictObject({ prompt: Text, story: Text }).optional(),
    }),
  ),
  offerings: z.record(Id, z.strictObject({ name: Text, note: Text })).default({}),
  tablets: z
    .record(
      Id,
      z.strictObject({
        title: Text,
        story: Text,
        prompt: Text,
        /** transcribe only: the message in this language. */
        text: Text.optional(),
        interpret: InterpretTranslation.optional(),
      }),
    )
    .default({}),
});
export type OracleTranslation = z.infer<typeof OracleTranslation>;
