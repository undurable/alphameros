import { describe, expect, it } from 'vitest';
import { Exercise } from './schemas.ts';
import { asksForReading, lessonItemKeys, lessonProgress, shuffle } from './view.ts';

const lesson = { letterIds: ['alpha', 'beta'], lemmaIds: ['logos'] };

describe('lesson progress', () => {
  it('lists item keys', () => {
    expect(lessonItemKeys(lesson)).toEqual(['letter:alpha', 'letter:beta', 'lemma:logos']);
  });

  it('counts items reviewed at least once', () => {
    const items = new Map([
      ['letter:alpha', { reviews: 3 }],
      ['lemma:logos', { reviews: 1 }],
    ]);
    expect(lessonProgress(lesson, items)).toBeCloseTo(2 / 3);
    expect(lessonProgress(lesson, new Map())).toBe(0);
    expect(lessonProgress({ letterIds: [], lemmaIds: [] }, items)).toBe(0);
  });
});

describe('asksForReading', () => {
  const read = (greek: string, answers: string[]) =>
    Exercise.parse({ id: 'x', type: 'read-greek', prompt: 'p', greek, answers, itemRefs: [{ itemType: 'lemma', itemId: 'x' }] });

  it('hides the transliteration when the answer is the reading', () => {
    expect(asksForReading(read('θεός', ['theos']))).toBe(true);
    expect(asksForReading(read('Ὅμηρος', ['Homēros']))).toBe(true);
  });

  it('shows it when the answer is a meaning', () => {
    expect(asksForReading(read('ἵππος', ['horse']))).toBe(false);
  });

  it('match: only gloss matching shows the transliteration', () => {
    const pairs = [{ itemType: 'letter', itemId: 'a' }, { itemType: 'letter', itemId: 'b' }];
    expect(asksForReading(Exercise.parse({ id: 'm', type: 'match', prompt: 'p', pairs }))).toBe(true);
    expect(asksForReading(Exercise.parse({ id: 'm', type: 'match', prompt: 'p', pairs, show: 'gloss' }))).toBe(false);
    const lemmaPairs = [{ itemType: 'lemma', itemId: 'a' }, { itemType: 'lemma', itemId: 'b' }];
    expect(asksForReading(Exercise.parse({ id: 'm', type: 'match', prompt: 'p', pairs: lemmaPairs }))).toBe(false);
  });
});

describe('shuffle', () => {
  it('is a permutation and does not mutate the input', () => {
    const xs = [1, 2, 3, 4, 5];
    let seed = 1;
    const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const out = shuffle(xs, random);
    expect([...out].sort()).toEqual(xs);
    expect(xs).toEqual([1, 2, 3, 4, 5]);
  });
});
