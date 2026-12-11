import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Content } from './load.ts';
import { readContent } from './load.ts';
import { localize, readTranslation, type Translation } from './localize.ts';
import { Lemma, Lesson } from './schemas.ts';

const hippos = Lemma.parse({ id: 'hippos', greek: 'ἵππος', translit: 'hippos', gloss: 'horse', pos: 'noun', genitive: 'ἵππου', gender: 'mf', derivatives: ['hippodrome'], stage: 0 });
const lesson = Lesson.parse({
  id: 'l1',
  order: 1,
  title: 'One',
  objectives: ['Learn a word'],
  lemmaIds: ['hippos'],
  exercises: [
    { id: 'read', type: 'read-greek', prompt: 'Read it', greek: 'ἵππος', answers: ['hippos'], distractors: ['ippos'], itemRefs: [{ itemType: 'lemma', itemId: 'hippos' }] },
    { id: 'mean', type: 'read-greek', prompt: 'Mean it', greek: 'ἵππος', answers: ['horse'], distractors: ['house'], itemRefs: [{ itemType: 'lemma', itemId: 'hippos' }] },
  ],
});
const content: Content = { letters: [], lemmas: [hippos], lessons: [lesson], fragments: [], stages: [] };

const good: Translation = {
  letters: {},
  lemmas: { hippos: { gloss: 'cavallo', derivatives: ['ippodromo'] } },
  lessons: [
    {
      id: 'l1',
      title: 'Uno',
      objectives: ['Imparare una parola'],
      exercises: {
        read: { prompt: 'Leggilo' },
        mean: { prompt: 'Che cosa significa?', answers: ['cavallo'], distractors: ['casa'] },
      },
    },
  ],
  stages: {},
};

const stage = {
  id: 'first-steps',
  number: 1,
  title: 'First steps',
  lessons: { from: 1, to: 2 },
  topics: ['The cases', 'The present'],
  reading: 'A fable',
};

describe('localize', () => {
  it('replaces the translatable text and keeps Greek, readings and references', () => {
    const { content: it_, problems } = localize(content, good, 'it');
    expect(problems).toEqual([]);
    expect(it_.lemmas[0]?.gloss).toBe('cavallo');
    expect(it_.lemmas[0]?.greek).toBe('ἵππος');
    expect(it_.lemmas[0]?.derivatives).toEqual(['ippodromo']);
    const [read, mean] = it_.lessons[0]?.exercises ?? [];
    expect(read).toMatchObject({ prompt: 'Leggilo', answers: ['hippos'], distractors: ['ippos'] });
    expect(mean).toMatchObject({ answers: ['cavallo'], distractors: ['casa'] });
    expect(it_.lessons[0]?.title).toBe('Uno');
    expect(content.lessons[0]?.title).toBe('One'); // the source is not mutated
  });

  it('shows no English derivatives when the translation has none', () => {
    const { content: it_ } = localize(content, { ...good, lemmas: { hippos: { gloss: 'cavallo' } } }, 'it');
    expect(it_.lemmas[0]?.derivatives).toEqual([]);
  });

  it('reports missing, unknown and misplaced translations', () => {
    const bad: Translation = {
      letters: {},
      lemmas: { logos: { gloss: 'parola' } },
      lessons: [
        {
          id: 'l1',
          title: 'Uno',
          objectives: [],
          exercises: {
            read: { prompt: 'Leggilo', answers: ['ippos'] },
            mean: { prompt: 'Che cosa significa?' },
            gone: { prompt: '?' },
          },
        },
      ],
      stages: {},
    };
    expect(localize(content, bad, 'it').problems).toEqual([
      'it: lemma hippos: missing gloss',
      'it: lemmas: unknown id "logos"',
      'it: lesson l1: expected 1 objective(s), got 0',
      'it: lesson l1: unknown id "gone"',
      'it: lesson l1 / exercise read: answers are readings or letters and must not be translated',
      'it: lesson l1 / exercise mean: answers are meanings and must be translated',
    ]);
  });
});

describe('localize stages', () => {
  const staged: Content = { ...content, stages: [stage] };

  it('translates title, topics and reading', () => {
    const tr: Translation = {
      ...good,
      stages: {
        'first-steps': { title: 'Primi passi', topics: ['I casi', 'Il presente'], reading: 'Una favola' },
      },
    };
    const { content: it_, problems } = localize(staged, tr, 'it');
    expect(problems).toEqual([]);
    expect(it_.stages[0]).toMatchObject({
      title: 'Primi passi',
      topics: ['I casi', 'Il presente'],
      reading: 'Una favola',
      lessons: { from: 1, to: 2 },
    });
  });

  it('reports missing, short and unknown stages', () => {
    expect(localize(staged, good, 'it').problems).toEqual(['it: stage first-steps: missing']);
    const tr: Translation = {
      ...good,
      stages: {
        'first-steps': { title: 'Primi passi', topics: ['I casi'], reading: 'Una favola' },
        gone: { title: 'Via', topics: ['x'], reading: 'y' },
      },
    };
    expect(localize(staged, tr, 'it').problems).toEqual([
      'it: stage first-steps: expected 2 topic(s), got 1',
      'it: stages: unknown id "gone"',
    ]);
  });
});

describe('repository translations', () => {
  it('are complete', () => {
    const root = resolve(import.meta.dirname, '../../../content');
    const { content: c } = readContent(root);
    const { translation, problems } = readTranslation(root, 'it');
    expect([...problems, ...localize(c, translation, 'it').problems]).toEqual([]);
  });
});
