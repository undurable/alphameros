/**
 * What each puzzle shows and how its answer is checked. Pure; anything that
 * looks random (a cipher, the order of tiles) is seeded by the step id.
 */
import { hash, seeded } from '../seeded.ts';
import {
  isCipherLetter,
  latinToGreek,
  sameMessage,
  shift,
  substitute,
  substitutionKey,
  toEpigraphic,
} from './ciphers.ts';
import type { Finale, Puzzle, Tablet } from './schemas.ts';

type Of<T extends Puzzle['type']> = Extract<Puzzle, { type: T }>;

/** transcribe: the tablet in Greek letters, and the check of a typed answer. */
export const transcribeTablet = (p: Of<'transcribe'>): string => latinToGreek(p.text) ?? '';
export const checkTranscribe = (p: Of<'transcribe'>, typed: string): boolean =>
  sameMessage(typed, p.text);

/** shift: the enciphered word, and the word read with the wheel turned back by `turn`. */
export function shiftTablet(p: Of<'shift'>): { plain: string; cipher: string } {
  const plain = toEpigraphic(p.word);
  return { plain, cipher: shift(plain, p.shift) };
}
export const readWheel = (cipher: string, turn: number): string => shift(cipher, -turn);
export const checkShift = (p: Of<'shift'>, turn: number): boolean => {
  const { plain, cipher } = shiftTablet(p);
  return readWheel(cipher, turn) === plain;
};

/** cryptogram: plain and enciphered text, and the answer for each cipher letter. */
export function cryptogramTablet(id: string, p: Of<'cryptogram'>) {
  const plain = toEpigraphic(p.text);
  const key = substitutionKey(id);
  const cipher = substitute(plain, key);
  /** cipher letter → plain letter, for the letters that occur. */
  const solution = new Map<string, string>();
  for (const [pl, ci] of key) if (plain.includes(pl)) solution.set(ci, pl);
  /** The given letters, keyed by their cipher letter. */
  const given = new Map(p.given.map((pl) => [key.get(pl) as string, pl]));
  return { plain, cipher, solution, given };
}

/** True when every cipher letter in the text has its right plain letter. */
export function checkCryptogram(
  solution: ReadonlyMap<string, string>,
  guesses: ReadonlyMap<string, string>,
): boolean {
  return [...solution].every(([ci, pl]) => guesses.get(ci) === pl);
}

/** Letters of a cipher text in reading order, without repeats. */
export const cipherLetters = (cipher: string): string[] => [
  ...new Set(Array.from(cipher).filter(isCipherLetter)),
];

/** Shuffle with a seed: the same order on every visit. */
function seededShuffle<T>(xs: readonly T[], seed: string): T[] {
  const random = seeded(hash(seed));
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  // A shuffle that changes nothing gives the answer away: rotate it by one.
  if (out.length > 1 && out.every((x, i) => x === xs[i])) out.push(out.shift() as T);
  return out;
}

/**
 * A tile board: tiles to place, and slots grouped into words. The answer is
 * the tiles' text, word by word.
 */
export interface TileBoard {
  tiles: string[];
  /** Number of tiles in each word of the answer. */
  groups: number[];
  answer: string[];
}

/** riddle: the answer's letters and the decoys, shuffled. */
export function riddleBoard(id: string, p: Of<'riddle'>): TileBoard {
  const words = toEpigraphic(p.answer).split(' ');
  const letters = words.flatMap((w) => Array.from(w));
  return {
    tiles: seededShuffle([...letters, ...p.decoys], id),
    groups: words.map((w) => Array.from(w).length),
    answer: words,
  };
}

/**
 * finale: the fragments the act's tablets gave. Letter fragments fill the
 * answer letter by letter; word fragments fill it word by word.
 */
export function finaleBoard(finale: Finale, tablets: readonly Pick<Tablet, 'reward'>[]): TileBoard {
  const fragments = tablets.map((t) => t.reward.fragment);
  const words = finale.answer.map(toEpigraphic);
  const byLetter = fragments.every((f) => Array.from(f).length === 1);
  return {
    tiles: seededShuffle(fragments, finale.id),
    groups: byLetter ? words.map((w) => Array.from(w).length) : words.map(() => 1),
    answer: words,
  };
}

/** True when the placed tiles (in slot order) spell the answer. */
export function checkBoard(board: TileBoard, placed: readonly string[]): boolean {
  let at = 0;
  return board.groups.every((n, g) => {
    const word = placed.slice(at, (at += n)).join('');
    return word === board.answer[g];
  });
}
