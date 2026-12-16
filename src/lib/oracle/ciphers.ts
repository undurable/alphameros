/**
 * The oracle's ciphers (docs/oracle.md). Pure functions; a tablet's cipher is
 * fixed by its id, so it looks the same on every visit and every device.
 *
 * Tablets are written like inscriptions: capitals, no accents or breathings,
 * words kept apart by spaces (real inscriptions often ran words together; we
 * keep the spaces, or the puzzles would be too hard for beginners).
 */
import { stripDiacritics } from '../greek/normalize.ts';
import { hash, seeded } from '../seeded.ts';

/** The 24 letters of the Ionic alphabet, in order: the cipher wheel. */
export const ALPHABET = Array.from('ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ');
const INDEX = new Map(ALPHABET.map((l, i) => [l, i]));

export const isCipherLetter = (ch: string): boolean => INDEX.has(ch);

/**
 * Greek text as an inscription: capitals without diacritics, letters and
 * single spaces only (punctuation and elision marks dropped).
 */
export function toEpigraphic(greek: string): string {
  return stripDiacritics(greek)
    .toUpperCase()
    .replace(/[^ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Move every letter `n` places along the alphabet (negative: backwards); the rest stays. */
export function shift(text: string, n: number): string {
  const k = ((n % 24) + 24) % 24;
  return Array.from(text)
    .map((ch) => {
      const i = INDEX.get(ch);
      return i === undefined ? ch : (ALPHABET[(i + k) % 24] as string);
    })
    .join('');
}

/**
 * A substitution alphabet fixed by `seed`: plain letter → cipher letter.
 * No letter stands for itself.
 */
export function substitutionKey(seed: string): Map<string, string> {
  const random = seeded(hash(seed));
  const out = [...ALPHABET];
  // Shuffle until no letter is left in place (a derangement); a few tries at most.
  do {
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [out[i], out[j]] = [out[j] as string, out[i] as string];
    }
  } while (out.some((l, i) => l === ALPHABET[i]));
  return new Map(ALPHABET.map((l, i) => [l, out[i] as string]));
}

/** Encipher epigraphic text with a substitution key. */
export function substitute(text: string, key: ReadonlyMap<string, string>): string {
  return Array.from(text)
    .map((ch) => key.get(ch) ?? ch)
    .join('');
}

/**
 * Latin letters → Greek letters, one sound at a time: how the oracle writes a
 * message in the learner's own language. Digraphs first (ph, th, ch, ps, ou,
 * qu); h alone is silent in Italian and has no Greek capital, so it is dropped.
 */
const LATIN_DIGRAPHS: Record<string, string> = {
  ph: 'Φ',
  th: 'Θ',
  ch: 'Χ',
  ps: 'Ψ',
  ou: 'ΟΥ',
  qu: 'ΚΟΥ',
};
const LATIN_LETTERS: Record<string, string> = {
  a: 'Α',
  b: 'Β',
  c: 'Κ',
  d: 'Δ',
  e: 'Ε',
  f: 'Φ',
  g: 'Γ',
  h: '',
  i: 'Ι',
  j: 'Ι',
  k: 'Κ',
  l: 'Λ',
  m: 'Μ',
  n: 'Ν',
  o: 'Ο',
  p: 'Π',
  q: 'Κ',
  r: 'Ρ',
  s: 'Σ',
  t: 'Τ',
  u: 'ΟΥ',
  v: 'Β',
  w: 'ΟΥ',
  x: 'Ξ',
  y: 'Υ',
  z: 'Ζ',
};

/**
 * Write a Latin-letter message in Greek capitals. Spaces are kept; the
 * punctuation marks , . ! ? ' are dropped. Returns null if the text has a
 * character with no Greek counterpart (a digit, a symbol).
 */
export function latinToGreek(text: string): string | null {
  const s = stripDiacritics(text)
    .toLowerCase()
    .replace(/[’',.!?;:]/g, '');
  let out = '';
  for (let i = 0; i < s.length;) {
    const two = s.slice(i, i + 2);
    const digraph = LATIN_DIGRAPHS[two];
    if (digraph !== undefined) {
      out += digraph;
      i += 2;
      continue;
    }
    const ch = s[i] as string;
    if (/\s/.test(ch)) out += ' ';
    else if (ch in LATIN_LETTERS) out += LATIN_LETTERS[ch];
    else return null;
    i += 1;
  }
  return out.replace(/\s+/g, ' ').trim();
}

/**
 * The same message, however it was typed? Both sides are written in Greek
 * letters first, so the learner may answer with the message ("la chiave") or
 * with a letter-by-letter reading of the tablet ("la chiabe", "la khiabe").
 * Spaces and punctuation do not count; χ/κ and θ/τ count as the same letter,
 * since a silent h is the only difference.
 */
export function sameMessage(typed: string, message: string): boolean {
  const key = (s: string) =>
    (latinToGreek(s) ?? '\u0000').replace(/\s/g, '').replace(/Χ/g, 'Κ').replace(/Θ/g, 'Τ');
  return typed.trim() !== '' && key(typed) === key(message);
}
