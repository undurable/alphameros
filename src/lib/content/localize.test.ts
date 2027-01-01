import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Content } from './load.ts';
import { readContent } from './load.ts';
import { localize, readTranslation, type Translation } from './localize.ts';
import { Lemma, Lesson, Pattern, Theory } from './schemas.ts';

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
const pattern = Pattern.parse({
  id: 'declension',
  stage: 1,
  title: 'Declension',
  explanation: 'Endings change.',
  table: {
    columns: ['singular', 'plural'],
    rows: [{ label: 'nominative', forms: ['λόγος', 'λόγοι'] }],
  },
});
const content: Content = {
  letters: [],
  lemmas: [hippos],
  lessons: [lesson],
  practices: [],
  patterns: [pattern],
  theory: [],
  fragments: [],
  stages: [],
};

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
  practices: [],
  stages: {},
  patterns: {
    declension: {
      title: 'Declinazione',
      explanation: 'Le desinenze cambiano.',
      columns: ['singolare', 'plurale'],
      rows: ['nominativo'],
    },
  },
  theory: [],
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
  it('translates the theory of a pattern, keeping its Greek', () => {
    const theory = Theory.parse({
      id: 'declension',
      sections: [
        {
          title: 'Endings',
          text: 'They change.',
          examples: [{ greek: 'ὁ λόγος', mark: 'λόγος', translation: 'the word', note: 'English only' }],
        },
      ],
    });
    const source = { ...content, theory: [theory] };
    const section = { title: 'Desinenze', text: 'Cambiano.', examples: [{ translation: 'la parola' }] };
    const ok = localize(source, { ...good, theory: [{ id: 'declension', sections: [section] }] }, 'it');
    expect(ok.problems).toEqual([]);
    // A note without a translation is left out, not shown in English.
    expect(ok.content.theory[0]?.sections).toEqual([
      { ...section, examples: [{ greek: 'ὁ λόγος', mark: 'λόγος', translation: 'la parola' }] },
    ]);

    expect(localize(source, good, 'it').problems).toEqual(['it: theory declension: missing']);
    const short = { id: 'declension', sections: [{ ...section, examples: [] }, section] };
    expect(localize(source, { ...good, theory: [short, { id: 'gone', sections: [] }] }, 'it').problems).toEqual([
      'it: theory declension: expected 1 section(s), got 2',
      'it: theory declension / section 1: expected 1 example(s), got 0',
      'it: theory: unknown id "gone"',
    ]);
  });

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

  it('translates a pattern and keeps its forms', () => {
    const p = localize(content, good, 'it').content.patterns[0];
    expect(p?.title).toBe('Declinazione');
    expect(p?.table).toEqual({
      columns: ['singolare', 'plurale'],
      rows: [{ label: 'nominativo', forms: ['λόγος', 'λόγοι'] }],
    });
  });

  it('translates the meaning of a fill-ending sentence, and requires it', () => {
    const fill = Lesson.parse({
      ...lesson,
      exercises: [
        {
          id: 'fill',
          type: 'fill-ending',
          prompt: 'Fill',
          text: 'ὁ ἵππ[[ος]].',
          distractors: ['ον'],
          translation: 'The horse.',
          itemRefs: [{ itemType: 'lemma', itemId: 'hippos' }],
        },
      ],
    });
    const lessonTr = (exercises: Translation['lessons'][number]['exercises']) => ({
      ...good,
      lessons: [{ id: 'l1', title: 'Uno', objectives: ['Imparare una parola'], exercises }],
    });
    const ok = localize({ ...content, lessons: [fill] }, lessonTr({ fill: { prompt: 'Completa', translation: 'Il cavallo.' } }), 'it');
    expect(ok.problems).toEqual([]);
    expect(ok.content.lessons[0]?.exercises[0]).toMatchObject({ prompt: 'Completa', translation: 'Il cavallo.' });
    expect(localize({ ...content, lessons: [fill] }, lessonTr({ fill: { prompt: 'Completa' } }), 'it').problems).toEqual([
      'it: lesson l1 / exercise fill: missing translation',
    ]);
  });

  it('keeps the parse codes of a translated pattern', () => {
    const coded = Pattern.parse({
      ...pattern,
      table: {
        columns: ['singular', 'plural'],
        columnParse: [{ number: 'sg' }, { number: 'pl' }],
        rows: [{ label: 'nominative', parse: { case: 'nom' }, forms: ['λόγος', 'λόγοι'] }],
      },
    });
    const table = localize({ ...content, patterns: [coded] }, good, 'it').content.patterns[0]?.table;
    expect(table?.columnParse).toEqual([{ number: 'sg' }, { number: 'pl' }]);
    expect(table?.rows[0]).toEqual({ label: 'nominativo', parse: { case: 'nom' }, forms: ['λόγος', 'λόγοι'] });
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
      practices: [],
      stages: {},
      patterns: {
        declension: { title: 'D', explanation: 'E', columns: ['singolare'], rows: ['nominativo', 'x'] },
        extra: { title: 'D', explanation: 'E', columns: ['a'], rows: ['b'] },
      },
      theory: [],
    };
    expect(localize(content, bad, 'it').problems).toEqual([
      'it: lemma hippos: missing gloss',
      'it: lemmas: unknown id "logos"',
      'it: lesson l1: expected 1 objective(s), got 0',
      'it: lesson l1: unknown id "gone"',
      'it: lesson l1 / exercise read: answers are readings or letters and must not be translated',
      'it: lesson l1 / exercise mean: answers are meanings and must be translated',
      'it: pattern declension: expected 2 column(s), got 1',
      'it: pattern declension: expected 1 row label(s), got 2',
      'it: patterns: unknown id "extra"',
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
