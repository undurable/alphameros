/**
 * Greek text normalization. Pure functions, no I/O.
 *
 * All Greek stored in /content and in the database is NFC with
 * polytonic diacritics (accents, breathings, iota subscript).
 */

/** Typographic variants folded to their canonical letters. */
const VARIANT_LETTERS: Record<string, string> = {
  ϐ: 'β',
  ϑ: 'θ',
  ϕ: 'φ',
  ϰ: 'κ',
  ϱ: 'ρ',
  ϖ: 'π',
  ϲ: 'σ', // lunate sigma; final form is fixed by fixFinalSigma
  Ϲ: 'Σ',
  ϴ: 'Θ',
};

/**
 * Characters used for elision in the wild (ἐστ’ / ἐστ' / ἐστʼ / ἐστ᾽).
 * They are folded to U+2019 RIGHT SINGLE QUOTATION MARK.
 */
const ELISION_MARKS = /['ʼ᾽᾿]/g;
export const ELISION = '’';

/** Greek or Coptic + Greek Extended blocks, plus combining diacritics used by Greek. */
const GREEK_LETTER = /[Ͱ-Ͽἀ-῿]/u;

export function isGreekLetter(ch: string): boolean {
  return GREEK_LETTER.test(ch) && /\p{L}/u.test(ch);
}

/**
 * Use ς at the end of a word and σ elsewhere.
 * A sigma is final when the next character is not a letter or combining mark
 * (elision marks count as word-internal: δ’ is not relevant to sigma, but σ’ stays σ).
 */
export function fixFinalSigma(text: string): string {
  const chars = Array.from(text);
  return chars
    .map((ch, i) => {
      if (ch !== 'σ' && ch !== 'ς') return ch;
      let j = i + 1;
      while (j < chars.length && /\p{M}/u.test(chars[j] ?? '')) j++;
      const next = chars[j];
      const atEnd = next === undefined || (!/\p{L}/u.test(next) && next !== ELISION);
      return atEnd ? 'ς' : 'σ';
    })
    .join('');
}

/**
 * Canonical form for storage and comparison:
 * NFC, variant letters folded, elision marks unified, final sigma fixed.
 * NFC also maps oxia (ά U+1F71) to tonos (ά U+03AC) and the Greek
 * question mark U+037E to ';', and ano teleia U+0387 to '·' (U+00B7).
 */
export function normalizeGreek(text: string): string {
  const folded = Array.from(text.normalize('NFC'))
    .map((ch) => VARIANT_LETTERS[ch] ?? ch)
    .join('')
    .replace(ELISION_MARKS, ELISION);
  return fixFinalSigma(folded).normalize('NFC');
}

/** True when the string is already in canonical form. */
export function isNormalizedGreek(text: string): boolean {
  return normalizeGreek(text) === text;
}

/**
 * Remove accents, breathings, iota subscript, diaeresis and length marks.
 * Used for lenient answer matching, never for storage.
 */
export function stripDiacritics(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC');
}

export interface CompareOptions {
  /** Ignore accents, breathings and other diacritics. Default false. */
  ignoreDiacritics?: boolean;
  /** Ignore letter case. Default true. */
  ignoreCase?: boolean;
}

/** Compare two Greek strings after normalization (trimmed, whitespace collapsed). */
export function equalsGreek(a: string, b: string, options: CompareOptions = {}): boolean {
  const { ignoreDiacritics = false, ignoreCase = true } = options;
  const prep = (s: string): string => {
    let out = normalizeGreek(s.trim().replace(/\s+/g, ' '));
    if (ignoreDiacritics) out = stripDiacritics(out);
    if (ignoreCase) out = fixFinalSigma(out.toLocaleLowerCase('el'));
    return out;
  };
  return prep(a) === prep(b);
}
