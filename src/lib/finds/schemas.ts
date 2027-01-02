/** Zod schemas for the ancient finds (content/finds, docs/content-guide.md "Finds"). */
import { z } from 'zod';
import { Greek, Id } from '../content/schemas.ts';
import { isGreekWord } from '../content/inflect.ts';

const Text = z.string().min(1);

export const FindWord = z.strictObject({
  greek: Greek.refine(isGreekWord, 'must be one Greek word'),
  /** The course word that brings it back. Without one, it appears when all the others have. */
  lemma: Id.optional(),
  gloss: Text,
});
export type FindWord = z.infer<typeof FindWord>;

/** An inscription that the words learned bring back, and forgetting takes away. */
export const Find = z.strictObject({
  /** Seeds the order in which letters fade: never changes. */
  id: Id,
  title: Text,
  /** Where it was found and where it is now. */
  place: Text,
  edition: Text,
  license: Text,
  sourceUrl: z.url(),
  /** The object drawn behind the letters. */
  shape: z.enum(['leaf']),
  /** The text, line by line as it is drawn. */
  lines: z.array(z.array(FindWord).min(1)).min(1).max(3),
  translation: Text,
  about: Text,
});
export type Find = z.infer<typeof Find>;

export const FindsTranslation = z.record(
  Id,
  z.strictObject({
    title: Text,
    place: Text,
    glosses: z.array(Text).min(1),
    translation: Text,
    about: Text,
  }),
);
export type FindsTranslation = z.infer<typeof FindsTranslation>;
