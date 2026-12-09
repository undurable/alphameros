/**
 * Fading scaffolding: the transliteration is shown while the learner still
 * needs it, judged from the vitality of the letters in the word.
 */
import { SCAFFOLD } from '../decay/config.ts';
import { stripDiacritics } from '../greek/normalize.ts';
import type { Letter } from './schemas.ts';

/** Ids of the letters in `text`, in order of first appearance (accents, case and final sigma ignored). */
export function letterIdsIn(text: string, letters: readonly Letter[]): string[] {
  const byForm = new Map<string, string>();
  for (const l of letters) {
    byForm.set(l.lower, l.id);
    if (l.lowerFinal) byForm.set(l.lowerFinal, l.id);
  }
  const ids: string[] = [];
  for (const ch of stripDiacritics(text).toLowerCase()) {
    const id = byForm.get(ch);
    if (id && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

/**
 * True while any letter of `text` is below the "known" vitality: the learner
 * still needs the transliteration. A letter never reviewed has vitality 0.
 */
export function translitNeeded(
  text: string,
  letters: readonly Letter[],
  letterVitality: (letterId: string) => number,
  threshold: number = SCAFFOLD.translitKnown,
): boolean {
  return letterIdsIn(text, letters).some((id) => letterVitality(id) < threshold);
}
