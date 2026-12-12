import { describe, expect, it } from 'vitest';
import { Exercise, Pattern } from './schemas.ts';
import {
  cellParse,
  dictionaryTail,
  patternCells,
  asksForReading,
  lessonItemKeys,
  lessonProgress,
  resumeLesson,
  shuffle,
  upcomingStages,
} from './view.ts';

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

describe('resumeLesson', () => {
  const a = { id: 'a', letterIds: ['alpha'], lemmaIds: [] };
  const b = { id: 'b', letterIds: [], lemmaIds: ['logos', 'theos'] };
  const seen = (...keys: string[]) => new Map(keys.map((k) => [k, { reviews: 1 }]));

  it('is null before anything is started', () => {
    expect(resumeLesson([a, b], new Map())).toBeNull();
  });

  it('picks the lesson in progress', () => {
    expect(resumeLesson([a, b], seen('letter:alpha', 'lemma:logos'))).toBe(b);
  });

  it('picks the next lesson after a finished one', () => {
    expect(resumeLesson([a, b], seen('letter:alpha'))).toBe(b);
  });

  it('is done when every lesson is complete', () => {
    expect(resumeLesson([a, b], seen('letter:alpha', 'lemma:logos', 'lemma:theos'))).toBe('done');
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

describe('upcoming stages', () => {
  const stage = (number: number, from: number, to: number) => ({
    id: `s${number}`,
    number,
    title: `Stage ${number}`,
    lessons: { from, to },
    topics: ['topic'],
    reading: 'reading',
  });
  const stages = [stage(0, 1, 8), stage(1, 9, 30), stage(2, 31, 52)];
  const written = (n: number) => Array.from({ length: n }, (_, i) => ({ order: i + 1 }));

  it('drops the stages that are fully written', () => {
    expect(upcomingStages(stages, written(8)).map((s) => s.id)).toEqual(['s1', 's2']);
  });

  it('keeps only the missing lessons of a stage half written', () => {
    const [first, second] = upcomingStages(stages, written(10));
    expect(first?.lessons).toEqual({ from: 11, to: 30 });
    expect(second?.lessons).toEqual({ from: 31, to: 52 });
  });

  it('shows every stage when nothing is written, and none when all is', () => {
    expect(upcomingStages(stages, [])).toEqual(stages);
    expect(upcomingStages(stages, written(52))).toEqual([]);
  });
});

describe('dictionaryTail', () => {
  it('gives the genitive and the article of a noun', () => {
    expect(dictionaryTail({ genitive: 'λόγου', gender: 'm' })).toBe('λόγου, ὁ');
    expect(dictionaryTail({ genitive: 'παιδός', gender: 'mf' })).toBe('παιδός, ὁ/ἡ');
  });

  it('is null for words that are not nouns', () => {
    expect(dictionaryTail({})).toBeNull();
  });
});

describe('patterns', () => {
  const pattern = (columns: string[], rows: { label: string; forms: string[] }[]) =>
    Pattern.parse({ id: 'p', stage: 1, title: 'P', explanation: 'x', table: { columns, rows } });

  it('names each cell by row and column, or by row alone with one column', () => {
    expect(patternCells(pattern(['singular'], [{ label: 'nom.', forms: ['λόγος'] }]))).toEqual([
      { form: 'λόγος', label: 'nom.' },
    ]);
    expect(
      patternCells(pattern(['singular', 'plural'], [{ label: 'nom.', forms: ['λόγος', 'λόγοι'] }])),
    ).toEqual([
      { form: 'λόγος', label: 'nom. singular' },
      { form: 'λόγοι', label: 'nom. plural' },
    ]);
  });

  it('leaves out forms found in more than one cell', () => {
    const neuter = pattern(['singular'], [
      { label: 'nom.', forms: ['δῶρον'] },
      { label: 'acc.', forms: ['δῶρον'] },
      { label: 'gen.', forms: ['δώρου'] },
    ]);
    expect(patternCells(neuter)).toEqual([{ form: 'δώρου', label: 'gen.' }]);
  });

  it('counts patterns among the items of a lesson', () => {
    expect(lessonItemKeys({ letterIds: [], lemmaIds: ['logos'], patternIds: ['p'] })).toEqual([
      'lemma:logos',
      'pattern:p',
    ]);
  });
});

describe('cellParse', () => {
  const cell = (form: string, parse?: object) => ({ form, label: form, ...(parse ? { parse } : {}) });

  it('asks only the dimensions that vary, with the values found in the table', () => {
    const plural = cell('λέγουσι(ν)', { person: '3', number: 'pl' });
    const cells = [cell('λέγει', { person: '3', number: 'sg' }), plural];
    expect(cellParse(cells, plural)).toEqual({ answer: { number: 'pl' }, choices: { number: ['sg', 'pl'] } });
  });

  it('gives up when codes are missing or two cells share them', () => {
    const a = cell('λόγος', { case: 'nom' });
    expect(cellParse([a, cell('λόγον')], a)).toBeNull();
    expect(cellParse([a, cell('λόγοι', { case: 'nom' })], a)).toBeNull();
    expect(cellParse([a, cell('λόγοι', { case: 'nom' }), cell('λόγον', { case: 'acc' })], a)).toBeNull();
  });
});
