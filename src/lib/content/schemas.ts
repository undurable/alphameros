/**
 * Zod schemas for the static course content in /content.
 * Shared by the Astro build, the API and scripts/validate-content.ts.
 */
import { z } from 'zod';
import { isNormalizedGreek } from '../greek/normalize.ts';
import { fillGap, gapProblems, splitGap } from './gap.ts';
import { bareForm, isGreekWord } from './inflect.ts';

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

/**
 * What a learner's history can record: the items content refers to, plus
 * `oracle` (a solved step of the oracle game, docs/oracle.md). Oracle steps are
 * not taught or reviewed, so exercises never refer to them.
 */
export const RecordedItemType = z.enum([...ItemType.options, 'oracle']);
export type RecordedItemType = z.infer<typeof RecordedItemType>;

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

/**
 * What a `parse` exercise can ask about, and the values of each dimension.
 * The labels are in the UI messages, so content never translates them.
 */
export const PARSE_DIMENSIONS = {
  case: ['nom', 'gen', 'dat', 'acc', 'voc'],
  number: ['sg', 'pl'],
  gender: ['m', 'f', 'n'],
  person: ['1', '2', '3'],
  tense: ['pres', 'impf', 'fut', 'aor', 'perf', 'plpf'],
  mood: ['ind', 'subj', 'opt', 'imp', 'inf', 'part'],
  voice: ['act', 'mid', 'pass'],
} as const;
export type ParseDimension = keyof typeof PARSE_DIMENSIONS;
export const PARSE_ORDER = Object.keys(PARSE_DIMENSIONS) as ParseDimension[];

const parseValues = <D extends ParseDimension>(d: D) => z.enum(PARSE_DIMENSIONS[d]);
const ParseAnswer = z.strictObject({
  case: parseValues('case').optional(),
  number: parseValues('number').optional(),
  gender: parseValues('gender').optional(),
  person: parseValues('person').optional(),
  tense: parseValues('tense').optional(),
  mood: parseValues('mood').optional(),
  voice: parseValues('voice').optional(),
});
export type ParseAnswer = z.infer<typeof ParseAnswer>;
const ParseChoices = z.strictObject({
  case: z.array(parseValues('case')).min(2).optional(),
  number: z.array(parseValues('number')).min(2).optional(),
  gender: z.array(parseValues('gender')).min(2).optional(),
  person: z.array(parseValues('person')).min(2).optional(),
  tense: z.array(parseValues('tense')).min(2).optional(),
  mood: z.array(parseValues('mood')).min(2).optional(),
  voice: z.array(parseValues('voice')).min(2).optional(),
});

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
  z
    .object({
      ...exerciseBase,
      type: z.literal('parse'),
      /** The Greek shown: the form alone, or a sentence that contains it. */
      greek: Greek,
      /** In a sentence, the form to parse (highlighted). */
      form: Greek.optional(),
      /** The right value of each dimension asked about, e.g. { case: acc, number: sg }. */
      answer: ParseAnswer,
      /** Values offered per dimension, to keep to what has been taught. Default: all. */
      choices: ParseChoices.default({}),
      itemRefs,
    })
    .superRefine((ex, ctx) => {
      const issue = (path: (string | number)[], message: string) =>
        ctx.addIssue({ code: 'custom', path, message });
      const asked = PARSE_ORDER.filter((d) => ex.answer[d] !== undefined);
      if (!asked.length) issue(['answer'], 'ask about at least one dimension');
      for (const d of PARSE_ORDER) {
        const offered = ex.choices[d] as readonly string[] | undefined;
        if (!offered) continue;
        if (ex.answer[d] === undefined) issue(['choices', d], `${d} is not asked about`);
        else if (!offered.includes(ex.answer[d])) issue(['choices', d], `must include the answer, ${ex.answer[d]}`);
      }
      if (ex.form && !ex.greek.includes(ex.form)) issue(['form'], 'must appear in the Greek');
    }),
  z
    .object({
      ...exerciseBase,
      type: z.literal('fill-ending'),
      /** Greek with one missing ending: `τὸν λόγ[[ον]] βλέπει.` */
      text: z.string().min(1),
      /** Wrong endings offered with the right one. */
      distractors: z.array(Greek).min(1),
      /** Meaning of the whole sentence, shown once answered. */
      translation: z.string().min(1).optional(),
      itemRefs,
    })
    .superRefine((ex, ctx) => {
      const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
      const gap = splitGap(ex.text);
      if (!gap) {
        issue('text', 'needs exactly one gap, [[ending]]');
        return;
      }
      for (const p of gapProblems(gap)) issue('text', p);
      if (!isNormalizedGreek(fillGap(gap))) issue('text', 'Greek text must be normalized (run normalizeGreek)');
      if (ex.distractors.includes(gap.ending)) issue('distractors', 'must not include the answer');
      if (new Set(ex.distractors).size !== ex.distractors.length) issue('distractors', 'must differ');
    }),
  z
    .object({
      ...exerciseBase,
      type: z.literal('inflect'),
      /** The word to inflect, in its dictionary form. */
      greek: Greek,
      /** The form asked for, e.g. { case: acc, number: pl, gender: f }. The UI puts it in words. */
      parse: ParseAnswer,
      /** The form to type, one word; then any other right one (λύουσιν, λύουσι). */
      forms: z.array(Greek).min(1),
      itemRefs,
    })
    .superRefine((ex, ctx) => {
      const issue = (path: (string | number)[], message: string) =>
        ctx.addIssue({ code: 'custom', path, message });
      if (!PARSE_ORDER.some((d) => ex.parse[d] !== undefined)) issue(['parse'], 'ask for at least one dimension');
      ex.forms.forEach((f, i) => {
        if (!isGreekWord(f)) issue(['forms', i], 'must be one Greek word');
      });
      if (new Set(ex.forms.map(bareForm)).size !== ex.forms.length) {
        issue(['forms'], 'must differ in more than accents');
      }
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
      /** What each column is, as parse codes ([{ number: sg }, { number: pl }]). Lets review use `parse`. */
      columnParse: z.array(ParseAnswer).optional(),
      /** One row per case (or person…): a short label, its parse codes, and one form per column. */
      rows: z
        .array(
          z.object({
            label: z.string().min(1),
            parse: ParseAnswer.optional(),
            forms: z.array(Greek).min(1),
          }),
        )
        .min(1),
    }),
    /** Patterns to look at together with this one. */
    related: z.array(Id).default([]),
  })
  .superRefine((p, ctx) => {
    const { columns, columnParse, rows } = p.table;
    const issue = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: 'custom', path: ['table', ...path], message });
    rows.forEach((row, i) => {
      if (row.forms.length !== columns.length) {
        issue(['rows', i, 'forms'], `expected ${columns.length} form(s), one per column`);
      }
    });
    if (columnParse && columnParse.length !== columns.length) {
      issue(['columnParse'], `expected ${columns.length} entr(ies), one per column`);
    }
    // Parse codes are all or nothing for the rows, and a row and a column never say the same thing.
    const coded = rows.filter((r) => r.parse).length;
    if (coded && coded !== rows.length) issue(['rows'], 'give parse codes to every row or to none');
    rows.forEach((row, i) =>
      columnParse?.forEach((col, j) => {
        const both = PARSE_ORDER.filter((d) => row.parse?.[d] !== undefined && col[d] !== undefined);
        if (both.length) issue(['rows', i, 'parse'], `${both.join(', ')} also set by column ${j + 1}`);
      }),
    );
  });
export type Pattern = z.infer<typeof Pattern>;

/**
 * The longer explanation of a pattern, opened only by those who want it: short
 * sections, each with examples. One file per pattern in content/theory/, with
 * the pattern's id; a pattern may have none yet.
 */
export const Theory = z.strictObject({
  id: Id,
  sections: z
    .array(
      z.strictObject({
        title: z.string().min(1),
        text: z.string().min(1),
        examples: z
          .array(
            z
              .strictObject({
                greek: Greek,
                /** The part of `greek` the example is about, highlighted. */
                mark: Greek.optional(),
                translation: z.string().min(1),
                /** What to notice in this example. */
                note: z.string().min(1).optional(),
              })
              .refine((e) => !e.mark || e.greek.includes(e.mark), {
                path: ['mark'],
                message: 'must appear in the Greek',
              }),
          )
          .min(1),
      }),
    )
    .min(1),
});
export type Theory = z.infer<typeof Theory>;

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

/**
 * An optional lesson of exercises on grammar already taught. It introduces
 * nothing and has no number: it belongs to the lesson it comes after.
 */
export const Practice = z.strictObject({
  id: Id,
  /** The lesson it comes after: its words and patterns, and those before, are all it can use. */
  after: Id,
  title: z.string().min(1),
  objectives: z.array(z.string().min(1)).min(1),
  patternIds: z.array(Id).min(1),
  exercises: z.array(Exercise).min(1),
});
export type Practice = z.infer<typeof Practice>;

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
