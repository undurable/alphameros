import { describe, expect, it } from 'vitest';
import type { ItemLike } from '../content/view.ts';
import {
  chaptersInOrder,
  chapterStates,
  openChapter,
  reachedEndings,
  reviewsFor,
} from './chapters.ts';
import { OracleFile, Scene } from './schemas.ts';

const chapter = (id: string, number: number, unlockAfter: string) => ({
  id,
  number,
  unlockAfter,
  title: id,
  scenes: ['a', 'b'].map((e) => ({
    id: e,
    title: e,
    text: ['Done.'],
    ending: { id: `${id}-${e}`, offering: `gift-${id}-${e}` },
  })),
});
const oracle = OracleFile.parse({
  // Out of order on purpose: chapters are read by number.
  chapters: [
    chapter('two', 2, 'lesson-2'),
    chapter('one', 1, 'lesson-1'),
    chapter('three', 3, 'lesson-2'),
  ],
});
const chapters = chaptersInOrder(oracle);
const lessons = [
  { id: 'lesson-1', letterIds: ['alpha'], lemmaIds: [], patternIds: [] },
  { id: 'lesson-2', letterIds: [], lemmaIds: ['logos', 'theos'], patternIds: [] },
];
const seen = (...keys: string[]): Map<string, ItemLike> =>
  new Map(keys.map((k) => [k, { reviews: 1 }]));

describe('chapterStates', () => {
  it('waits for the first lesson before anything opens', () => {
    expect(chapterStates(chapters, lessons, new Map())).toEqual(['waiting', 'locked', 'locked']);
    expect(openChapter(chapters, lessons, new Map())).toBeNull();
  });

  it('opens a chapter once its whole lesson is complete', () => {
    expect(openChapter(chapters, lessons, seen('letter:alpha'))?.id).toBe('one');
    expect(
      chapterStates(chapters, lessons, seen('letter:alpha', 'oracle:one-a', 'lemma:logos')),
    ).toEqual(['read', 'waiting', 'locked']);
  });

  it('goes one chapter at a time, whichever ending was reached', () => {
    const items = seen('letter:alpha', 'lemma:logos', 'lemma:theos', 'oracle:one-b');
    expect(chapterStates(chapters, lessons, items)).toEqual(['read', 'open', 'locked']);
  });

  it('never loses a chapter that was read, even if the lesson is forgotten', () => {
    expect(chapterStates(chapters, lessons, seen('oracle:one-a'))[0]).toBe('read');
  });
});

describe('reachedEndings', () => {
  it('lists only the endings the learner has found', () => {
    const [one] = chapters;
    if (!one) throw new Error('missing in test data');
    expect(reachedEndings(one, seen('oracle:one-b', 'oracle:two-a')).map((e) => e.id)).toEqual([
      'one-b',
    ]);
  });
});

describe('reviewsFor', () => {
  const word = (greek: string, lemma: string) => ({ greek, lemma, gloss: lemma });
  const scene = Scene.parse({
    id: 's',
    title: 's',
    text: ['x'],
    words: [
      word('ὁ', 'ho'),
      word('θεὸς', 'theos'),
      word('καὶ', 'kai'),
      word('ὁ', 'ho'),
      word('ἵππος', 'hippos'),
    ],
    key: 4,
  });
  const summary = (right: boolean, lookedUp: number[]) =>
    reviewsFor(scene, right, new Set(lookedUp)).map((r) => `${r.itemId} ${r.result}`);

  it('counts each word read without help once', () => {
    expect(summary(true, [])).toEqual([
      'ho correct',
      'theos correct',
      'kai correct',
      'hippos correct',
    ]);
  });

  it('says nothing about words that were looked up', () => {
    expect(summary(true, [0, 4])).toEqual(['theos correct', 'kai correct']);
  });

  it('after a wrong choice, only the word that decides was not remembered', () => {
    expect(summary(false, [])).toEqual(['hippos incorrect']);
  });
});
