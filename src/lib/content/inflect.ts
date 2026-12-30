/**
 * Checking the answer of an `inflect` exercise: the learner types a form.
 * Accents and breathings are not asked for (they are hard to type, and the
 * course teaches them for reading only); the iota subscript is, because it is
 * often all that tells a dative from a nominative (χώρα, χώρᾳ).
 */
import { fixFinalSigma, normalizeGreek } from '../greek/normalize.ts';

/** The keys of the on-screen keyboard: the alphabet, then the letters with iota subscript. */
export const GREEK_KEYS = [...'αβγδεζηθικλμνξοπρστυφχψω', 'ᾳ', 'ῃ', 'ῳ'];

const IOTA_SUBSCRIPT = '\u0345';

/** A form without accents, breathings or capitals, with its iota subscript kept. */
export function bareForm(text: string): string {
  const letters = Array.from(normalizeGreek(text.trim()).toLocaleLowerCase('el').normalize('NFD'))
    .filter((ch) => ch === IOTA_SUBSCRIPT || !/\p{M}/u.test(ch))
    .join('');
  return fixFinalSigma(letters.normalize('NFC'));
}

/** True for one word in Greek letters: anything else cannot be checked yet. */
export function isGreekWord(text: string): boolean {
  return /^[\p{Script=Greek}\p{M}]+$/u.test(text.trim().normalize('NFC'));
}

/** True when what was typed is one of the forms accepted. */
export function isRightForm(typed: string, forms: readonly string[]): boolean {
  const bare = bareForm(typed);
  return forms.some((f) => bareForm(f) === bare);
}

/** Put a key at the selection of the text typed so far (`''` deletes); returns the text and the new caret. */
export function pressKey(
  text: string,
  start: number,
  end: number,
  key: string,
): { text: string; caret: number } {
  const from = key === '' && start === end ? Math.max(0, start - 1) : start;
  return {
    text: fixFinalSigma(text.slice(0, from) + key + text.slice(end)),
    caret: from + key.length,
  };
}
