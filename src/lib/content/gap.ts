/**
 * The gap markup of `fill-ending` exercises: one ending in double square
 * brackets at the end of a word, `τὸν λόγ[[ον]] βλέπει`, like the lacunae of
 * fragments.
 */
export interface Gap {
  /** Text before the gap, ending with the stem of the word. */
  before: string;
  /** The missing ending. */
  ending: string;
  /** Text after the gap, starting with a space or punctuation (or empty). */
  after: string;
}

const GAP = /\[\[([^[\]]+)\]\]/g;

/** Split text with exactly one gap; null when there are none or several. */
export function splitGap(text: string): Gap | null {
  const all = [...text.matchAll(GAP)];
  const m = all[0];
  if (all.length !== 1 || !m || m.index === undefined || m[1] === undefined) return null;
  return { before: text.slice(0, m.index), ending: m[1], after: text.slice(m.index + m[0].length) };
}

/** The text with the gap filled by `ending` (the answer, unless another is given). */
export function fillGap(gap: Gap, ending = gap.ending): string {
  return `${gap.before}${ending}${gap.after}`;
}

/** Problems with the gap's position: it must end a word that has a stem. */
export function gapProblems(gap: Gap): string[] {
  const problems: string[] = [];
  if (!/\p{L}$/u.test(gap.before)) problems.push('the gap must follow the stem of a word');
  if (/^\p{L}/u.test(gap.after)) problems.push('the gap must end its word (an ending)');
  return problems;
}
