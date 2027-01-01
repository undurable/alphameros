/**
 * Zod schemas for the oracle game's content, content/oracle/oracle.yaml
 * (docs/oracle.md). Like the course, the English file is the source and
 * content/i18n/<locale>/oracle.yaml holds only the translatable text.
 */
import { z } from 'zod';
import { Greek, Id } from '../content/schemas.ts';

const Text = z.string().min(1);

/** The drawings a scene or a gift can use (src/components/oracle/drawings.tsx). */
export const Drawing = z.enum([
  // People and animals
  'talker',
  'silent',
  'scholar',
  'woman',
  'scribe',
  'god',
  'goddess',
  'horse',
  'serpent',
  // Places and things
  'door',
  'stone',
  'spring',
  'spring-dark',
  'boat',
  'table',
  'amphora',
  'bread',
  'sun',
  'rain',
  'dust',
  'lamp-out',
  // Gifts
  'tunic',
  'honey-cake',
  'owl',
  'knucklebones',
  'lamp',
  'reed-pen',
  'roll',
  'clay-snake',
  'wax-tablet',
  'cup',
  'lyre',
  'ladder',
  'votive-tablet',
  'wreath',
  'boots',
  'ram',
  'potsherd',
  'top',
]);
export type Drawing = z.infer<typeof Drawing>;

/** One drawing on the 400 × 260 picture; `y` is the ground unless given. */
const Figure = z.strictObject({
  name: Drawing,
  x: z.number(),
  y: z.number().default(236),
  scale: z.number().positive().default(1),
  /** Facing left. */
  flip: z.boolean().default(false),
});
export type Figure = z.infer<typeof Figure>;

const Picture = z.strictObject({
  /** What the picture shows, for screen readers. */
  alt: Text,
  figures: z.array(Figure).min(1),
});
export type Picture = z.infer<typeof Picture>;

/** One word of the oracle's sentence, as written there, and what it means there. */
const Word = z.strictObject({ greek: Greek, lemma: Id, gloss: Text });
export type Word = z.infer<typeof Word>;

/**
 * Something the learner can do or say. After a sentence, options are actions
 * and one is `right`. In an open question they are answers in Greek, `text`
 * is their meaning, and none is wrong.
 */
const Option = z.strictObject({
  text: Text,
  greek: Greek.optional(),
  lemma: Id.optional(),
  to: Id,
  right: z.literal(true).optional(),
});
export type Option = z.infer<typeof Option>;

/**
 * One screen of the story. It leads on in exactly one way: `options`, `next`
 * or `ending`; or it is a `detour`, which goes back to the scene it came from.
 */
export const Scene = z.strictObject({
  id: Id,
  title: Text,
  /** An ending has none: it shows its gift. */
  picture: Picture.optional(),
  text: z.array(Text).min(1),
  /** What the oracle says: a sentence to read and act on. */
  words: z.array(Word).min(1).optional(),
  /** Index of the word that decides, explained after a wrong choice. */
  key: z.number().int().nonnegative().optional(),
  /** The sentence in the learner's language, shown once it is understood. */
  means: Text.optional(),
  ask: Text.optional(),
  options: z.array(Option).min(2).optional(),
  next: Id.optional(),
  /** Where a wrong choice leads. */
  detour: z.literal(true).optional(),
  /** The chapter ends here. The ending's id keys the learner's progress: never rename it. */
  ending: z.strictObject({ id: Id, offering: Id }).optional(),
});
export type Scene = z.infer<typeof Scene>;

export const Chapter = z.strictObject({
  id: Id,
  number: z.number().int().positive(),
  /** The lesson that must be complete before the chapter opens. */
  unlockAfter: Id,
  title: Text,
  /** The first scene is where the chapter starts. */
  scenes: z.array(Scene).min(1),
});
export type Chapter = z.infer<typeof Chapter>;

/** A gift: the reward for an ending, kept in the treasury. */
export const Offering = z.strictObject({
  id: Id,
  drawing: Drawing,
  name: Text,
  /** Greek name of the object. */
  greek: Greek,
  /** Two lines on the real object. */
  note: Text,
});
export type Offering = z.infer<typeof Offering>;

export const OracleFile = z.strictObject({
  offerings: z.array(Offering).default([]),
  chapters: z.array(Chapter).min(1),
});
export type Oracle = z.infer<typeof OracleFile>;

export const EMPTY_ORACLE: Oracle = { offerings: [], chapters: [] };

/** content/i18n/<locale>/oracle.yaml: the translatable text, by id; lists in the source's order. */
const SceneTranslation = z.strictObject({
  title: Text,
  alt: Text.optional(),
  text: z.array(Text).min(1),
  gloss: z.array(Text).optional(),
  means: Text.optional(),
  ask: Text.optional(),
  options: z.array(Text).optional(),
});
export const OracleTranslation = z.strictObject({
  offerings: z.record(Id, z.strictObject({ name: Text, note: Text })).default({}),
  chapters: z.record(Id, z.strictObject({ title: Text, scenes: z.record(Id, SceneTranslation) })),
});
export type OracleTranslation = z.infer<typeof OracleTranslation>;
