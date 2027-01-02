/**
 * What is left of a find in the learner's memory. Nothing is stored: a find is
 * the visible face of words that already fade (docs/decisions.md, 2027-01-02).
 */
import { FADE } from '../decay/config.ts';
import { fadeWord, type FadedWord } from '../decay/fade.ts';
import { fadesAt, vitalityAt, type ItemState } from '../decay/model.ts';
import { stripDiacritics } from '../greek/normalize.ts';
import type { Find, FindWord } from './schemas.ts';

export const findWords = <W extends FindWord>(find: { lines: W[][] }): W[] => find.lines.flat();

/** The course words of a find, as item keys. */
export function findItemKeys(find: { lines: FindWord[][] }): string[] {
  return [...new Set(findWords(find).flatMap((w) => (w.lemma ? [`lemma:${w.lemma}`] : [])))];
}

/** A word as it is cut on the object: capitals, no accents. */
export const inscribed = (greek: string): string =>
  stripDiacritics(greek).toLocaleUpperCase('el').normalize('NFC');

export interface FindWordState {
  found: boolean;
  /** 0 while not found. A word the course does not teach lasts as the others do, on average. */
  vitality: number;
  faded: FadedWord;
}

export interface FindState {
  words: FindWordState[];
  found: number;
  complete: boolean;
  /** Average vitality of the words found, 0 when none is. */
  vitality: number;
  /** none: nothing found yet; lost: found, and forgotten again. */
  stage: 'none' | 'lost' | 'fading' | 'vivid';
  /** When the first of its words starts to fade; null when none is found. */
  fadesAt: number | null;
}

export function findState(
  find: Pick<Find, 'id' | 'lines'>,
  items: ReadonlyMap<string, ItemState>,
  now: number,
): FindState {
  const words = findWords(find);
  const met = (key: string) => {
    const s = items.get(key);
    return s && s.reviews > 0 ? s : undefined;
  };
  const keys = findItemKeys(find);
  const states = keys.flatMap((k) => met(k) ?? []);
  const vitalities = states.map((s) => vitalityAt(s, now));
  const mean = vitalities.length ? vitalities.reduce((a, b) => a + b, 0) / vitalities.length : 0;
  const allMet = states.length === keys.length && keys.length > 0;

  const out = words.map((w, i): FindWordState => {
    const state = w.lemma ? met(`lemma:${w.lemma}`) : undefined;
    const found = w.lemma ? state !== undefined : allMet;
    const vitality = !found ? 0 : state ? vitalityAt(state, now) : mean;
    return { found, vitality, faded: fadeWord(`${find.id}:${i}`, w.greek, vitality) };
  });
  const found = out.filter((w) => w.found).length;
  const weakest = Math.min(1, ...vitalities);
  return {
    words: out,
    found,
    complete: found === words.length,
    vitality: mean,
    stage: !found
      ? 'none'
      : mean < FADE.strokes
        ? 'lost'
        : weakest < FADE.pale
          ? 'fading'
          : 'vivid',
    fadesAt: states.length ? Math.min(...states.map((s) => fadesAt(s, FADE.pale))) : null,
  };
}

/** How much of each part is standing, from 0 (fallen) to 1 (whole): what the screen draws. */
export interface FindLevels {
  /** One per letter of the text. */
  letters: number[];
  body: number;
}

const STANDING = { ink: 1, pale: 0.4, lost: 0, text: 1 } as const;

export function findLevels(state: FindState): FindLevels {
  const letters = state.words.flatMap((w) =>
    w.faded.glyphs.map((g) => (w.found && w.faded.stage !== 'shadow' ? STANDING[g.state] : 0)),
  );
  const share = state.found / state.words.length;
  const kept = Math.min(1, Math.max(0.1, (state.vitality - 0.03) / 0.6));
  return { letters, body: state.found ? (0.42 + 0.58 * share) * kept : 0.07 };
}
