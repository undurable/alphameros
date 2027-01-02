import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readContent } from '../content/load.ts';
import { applyReview, type ItemState } from '../decay/model.ts';
import { checkFinds, localizeFinds, placeFind } from './content.ts';
import { readFinds, readFindsTranslation } from './load.ts';
import { Find } from './schemas.ts';
import { findItemKeys, findLevels, findState, findWords, inscribed } from './state.ts';

const DAY = 86_400_000;
const T0 = Date.UTC(2027, 0, 1);
const root = resolve('content');
const { content } = readContent(root);
const { finds, problems } = readFinds(root);
const tablet = finds.find((f) => f.id === 'petelia-tablet') as Find;

const met = (...lemmas: string[]) =>
  new Map<string, ItemState>(
    lemmas.map((id) => [`lemma:${id}`, applyReview(null, { result: 'correct', at: T0 })]),
  );
const ALL = ['ge', 'pais', 'eimi', 'kai', 'ouranos'];

describe('the finds in /content', () => {
  it('are valid and translated', () => {
    expect([...problems, ...checkFinds(finds, content)]).toEqual([]);
    const { translation, problems: read } = readFindsTranslation(root, 'it');
    const { finds: italian, problems: missing } = localizeFinds(finds, translation, 'it');
    expect([...read, ...missing]).toEqual([]);
    expect(findWords(italian[0] as Find).map((w) => w.gloss)).toContain('stellato');
  });

  it('are cut in capitals with one sign per letter, so each can fall alone', () => {
    for (const find of finds) {
      const letters = findWords(find).flatMap((w) => Array.from(inscribed(w.greek)));
      expect(letters.join('')).toMatch(/^[Α-Ω]+$/u);
      expect(findLevels(findState(find, new Map(), T0)).letters).toHaveLength(letters.length);
    }
  });

  it('know the first lesson that teaches each word', () => {
    const orders = findWords(placeFind(tablet, content.lessons)).map((w) => w.lesson?.order);
    expect(orders).toEqual([3, 7, 4, 2, 7, undefined]);
  });
});

describe('checks', () => {
  it('reports unknown words, words never taught, and finds nothing brings back', () => {
    const bad = (lemma?: string) =>
      checkFinds(
        [
          Find.parse({
            ...tablet,
            lines: [[{ greek: 'Γῆς', gloss: 'x', ...(lemma && { lemma }) }]],
          }),
        ],
        { lemmas: content.lemmas, lessons: content.lessons.filter((l) => l.order < 3) },
      );
    expect(bad('nope')).toEqual([expect.stringContaining('unknown lemma')]);
    expect(bad('ge')).toEqual([expect.stringContaining('no lesson teaches')]);
    expect(bad()).toEqual([expect.stringContaining('no word of the course')]);
    expect(bad('kai')).toEqual([]);
  });

  it('reports a translation that is missing, incomplete or unknown', () => {
    expect(localizeFinds(finds, {}, 'it').problems).toHaveLength(finds.length);
    const t = { title: 't', place: 'p', glosses: ['one'], translation: 't', about: 'a' };
    const { problems: p } = localizeFinds([tablet], { [tablet.id]: t, other: t }, 'it');
    expect(p).toEqual([expect.stringContaining('expected 6'), expect.stringContaining('other')]);
  });
});

describe('findState', () => {
  it('starts with no signal', () => {
    const s = findState(tablet, new Map(), T0);
    expect(s).toMatchObject({ found: 0, stage: 'none', complete: false, fadesAt: null });
    expect(findLevels(s).letters.every((l) => l === 0)).toBe(true);
  });

  it('finds the words learned; the one never taught waits for all the others', () => {
    const some = findState(tablet, met('kai', 'ge'), T0);
    expect(some.words.map((w) => w.found)).toEqual([true, false, false, true, false, false]);
    expect(some).toMatchObject({ found: 2, complete: false, stage: 'vivid' });

    const all = findState(tablet, met(...ALL), T0);
    expect(all).toMatchObject({ found: 6, complete: true, stage: 'vivid' });
    expect(findLevels(all)).toEqual({ letters: Array(32).fill(1), body: 1 });
  });

  it('crumbles as its words fade, and comes back when they are reviewed', () => {
    const items = met(...ALL);
    const standing = (days: number, from = items) =>
      findLevels(findState(tablet, from, T0 + days * DAY)).letters.reduce((a, b) => a + b, 0);
    expect(standing(0.5)).toBeLessThan(standing(0));
    expect(standing(1.5)).toBeLessThan(standing(0.5));
    expect(standing(30)).toBe(0);
    expect(findState(tablet, items, T0 + 0.5 * DAY).stage).toBe('fading');
    expect(findState(tablet, items, T0 + 30 * DAY)).toMatchObject({ stage: 'lost', found: 6 });

    const later = T0 + 30 * DAY;
    const back = new Map(
      [...items].map(([k, s]) => [k, applyReview(s, { result: 'correct', at: later })]),
    );
    expect(standing(30, back)).toBe(32);
    expect(standing(31, back)).toBeGreaterThan(standing(1));
  });

  it('is brought back by reviewing exactly its course words', () => {
    expect(findItemKeys(tablet).sort()).toEqual(ALL.map((id) => `lemma:${id}`).sort());
  });
});
