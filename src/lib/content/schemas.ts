/**
 * Zod schemas for the static course content in /content.
 * Shared by the Astro build, the API and scripts/validate-content.ts.
 */
import { z } from 'zod';
import { isNormalizedGreek } from '../greek/normalize.ts';

export const Id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'kebab-case id');

/** Greek text, stored in canonical form (NFC, final sigma fixed). */
export const Greek = z
  .string()
  .min(1)
  .refine(isNormalizedGreek, 'Greek text must be normalized (run normalizeGreek)');

/** A single letter form: NFC only (a lone σ must not become ς). */
const GreekLetterForm = z
  .string()
  .length(1)
  .refine((s) => s === s.normalize('NFC'), 'must be NFC');

export const ItemType = z.enum(['letter', 'lemma', 'pattern']);
export type ItemType = z.infer<typeof ItemType>;

export const ItemRef = z.object({ itemType: ItemType, itemId: Id });
export type ItemRef = z.infer<typeof ItemRef>;

export const Letter = z.object({
  id: Id,
  order: z.number().int().positive(),
  upper: GreekLetterForm,
  lower: GreekLetterForm,
  /** Word-final form, only for sigma. */
  lowerFinal: GreekLetterForm.optional(),
  name: z.object({ greek: Greek, translit: z.string().min(1) }),
  /** Erasmian pronunciation hint, in plain English. */
  sound: z.string().min(1),
  translit: z.string().min(1),
});
export type Letter = z.infer<typeof Letter>;

export const LettersFile = z.object({ letters: z.array(Letter).min(1) });

export const PartOfSpeech = z.enum([
  'noun',
  'verb',
  'adj',
  'adv',
  'pron',
  'prep',
  'conj',
  'particle',
  'article',
  'num',
  'interj',
]);

export const LemmaForm = z.object({
  greek: Greek,
  translit: z.string().min(1),
  /** Parsing, e.g. "gen. sg." or "aor. ind. act. 3sg". */
  parse: z.string().min(1),
});

/** Grammatical gender of a noun. `mf`: common gender (ὁ/ἡ παῖς). */
export const Gender = z.enum(['m', 'f', 'n', 'mf']);
export type Gender = z.infer<typeof Gender>;

/**
 * The six principal parts of a verb, added as the tenses are taught
 * (docs/curriculum.md §6). A part a verb lacks, or not taught yet, is left out.
 */
export const PrincipalParts = z.strictObject({
  present: Greek.optional(),
  future: Greek.optional(),
  aorist: Greek.optional(),
  perfect: Greek.optional(),
  perfectMiddle: Greek.optional(),
  aoristPassive: Greek.optional(),
});
export type PrincipalParts = z.infer<typeof PrincipalParts>;
export const PRINCIPAL_PARTS = [
  'present',
  'future',
  'aorist',
  'perfect',
  'perfectMiddle',
  'aoristPassive',
] as const satisfies readonly (keyof PrincipalParts)[];

export const Lemma = z
  .object({
    id: Id,
    greek: Greek,
    translit: z.string().min(1),
    gloss: z.string().min(1),
    pos: PartOfSpeech,
    /** Nouns: the genitive singular, the second half of the dictionary entry. */
    genitive: Greek.optional(),
    /** Nouns only. */
    gender: Gender.optional(),
    /** Verbs only. */
    principalParts: PrincipalParts.optional(),
    /** English words that come from this lemma (Italian ones live in content/i18n/it). */
    derivatives: z.array(z.string().min(1)).default([]),
    /** Rank in the frequency list the vocabulary is chosen from (curriculum §6); 1 is the most frequent. */
    freqRank: z.number().int().positive().optional(),
    /** The stage (Stage.number) where the lemma is introduced. */
    stage: z.number().int().nonnegative(),
    forms: z.array(LemmaForm).default([]),
    tags: z.array(z.string()).default([]),
  })
  .superRefine((l, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    if (l.pos === 'noun') {
      if (!l.genitive) issue('genitive', 'nouns need a genitive');
      if (!l.gender) issue('gender', 'nouns need a gender');
    } else {
      if (l.genitive) issue('genitive', 'only nouns have a genitive');
      if (l.gender) issue('gender', 'only nouns have a gender');
    }
    if (l.principalParts) {
      if (l.pos !== 'verb') issue('principalParts', 'only verbs have principal parts');
      else if (l.principalParts.present && l.principalParts.present !== l.greek) {
        issue('principalParts', 'the present must be the lemma itself');
      }
    }
  });
export type Lemma = z.infer<typeof Lemma>;

export const LemmasFile = z.object({ lemmas: z.array(Lemma).min(1) });

const exerciseBase = {
  id: Id,
  prompt: z.string().min(1),
};

const answers = z.array(z.string().min(1)).min(1);
const distractors = z.array(z.string().min(1)).default([]);
/** Items this exercise reviews: results are recorded against these. */
const itemRefs = z.array(ItemRef).min(1);

export const Exercise = z.discriminatedUnion('type', [
  z.object({
    ...exerciseBase,
    type: z.literal('match'),
    /** Each item is shown in Greek and matched to its translit, name or gloss. */
    pairs: z.array(ItemRef).min(2),
    /** What the right-hand column shows. Default: translit for letters, gloss for lemmas. */
    show: z.enum(['translit', 'name', 'gloss']).optional(),
  }),
  z.object({
    ...exerciseBase,
    type: z.literal('read-greek'),
    greek: Greek,
    answers,
    distractors,
    itemRefs,
  }),
  z.object({
    ...exerciseBase,
    type: z.literal('type-translit'),
    greek: Greek,
    answers,
    itemRefs,
  }),
  z.object({
    ...exerciseBase,
    type: z.literal('translate'),
    /** Source text: Greek when direction is grc→en, English otherwise. */
    source: z.string().min(1),
    direction: z.enum(['grc-en', 'en-grc']),
    answers,
    distractors,
    itemRefs,
  }),
  z.object({
    ...exerciseBase,
    type: z.literal('order-words'),
    /** Words in the correct order. */
    words: z.array(Greek).min(2),
    distractors: z.array(Greek).default([]),
    translation: z.string().min(1),
    itemRefs,
  }),
  // 'fill-lacuna' arrives in phase 3.
]);
export type Exercise = z.infer<typeof Exercise>;

/**
 * A grammar pattern (docs/curriculum.md §7): a table of forms with a short
 * explanation. Reviewed and faded like a word. One file per pattern in
 * content/patterns/. Rows may be added as later lessons extend the pattern;
 * the id keys learner progress and never changes.
 */
export const Pattern = z
  .object({
    id: Id,
    /** The stage (Stage.number) where the pattern is introduced. */
    stage: z.number().int().nonnegative(),
    title: z.string().min(1),
    explanation: z.string().min(1),
    table: z.object({
      /** Column headings, e.g. [singular, plural]. */
      columns: z.array(z.string().min(1)).min(1),
      /** One row per case (or person…): a short label and one form per column. */
      rows: z.array(z.object({ label: z.string().min(1), forms: z.array(Greek).min(1) })).min(1),
    }),
    /** Patterns to look at together with this one. */
    related: z.array(Id).default([]),
  })
  .superRefine((p, ctx) => {
    p.table.rows.forEach((row, i) => {
      if (row.forms.length !== p.table.columns.length) {
        ctx.addIssue({
          code: 'custom',
          path: ['table', 'rows', i, 'forms'],
          message: `expected ${p.table.columns.length} form(s), one per column`,
        });
      }
    });
  });
export type Pattern = z.infer<typeof Pattern>;

export const Lesson = z.object({
  id: Id,
  order: z.number().int().positive(),
  title: z.string().min(1),
  objectives: z.array(z.string().min(1)).min(1),
  letterIds: z.array(Id).default([]),
  lemmaIds: z.array(Id).default([]),
  patternIds: z.array(Id).default([]),
  exercises: z.array(Exercise).min(1),
});
export type Lesson = z.infer<typeof Lesson>;

/** A stage of the course (docs/curriculum.md §4). Its lessons may not be written yet. */
export const Stage = z.object({
  id: Id,
  number: z.number().int().nonnegative(),
  title: z.string().min(1),
  /** First and last lesson order of the stage: targets, not limits. */
  lessons: z.object({ from: z.number().int().positive(), to: z.number().int().positive() }),
  topics: z.array(z.string().min(1)).min(1),
  /** The text the stage ends with. */
  reading: z.string().min(1),
});
export type Stage = z.infer<typeof Stage>;

export const StagesFile = z.object({ stages: z.array(Stage).min(1) });

/** Phase 3. Defined now so the content format is settled early. */
export const Fragment = z.object({
  id: Id,
  author: z.string().min(1),
  work: z.string().min(1),
  /** Book/line/section reference, e.g. "1.1–5". */
  locus: z.string().min(1),
  edition: z.string().min(1),
  license: z.string().min(1),
  sourceUrl: z.url(),
  /** Gaps are marked [[word]] (Leiden-like square brackets for lost text). */
  text: Greek,
  glosses: z.record(z.string(), z.string()).default({}),
});
export type Fragment = z.infer<typeof Fragment>;
