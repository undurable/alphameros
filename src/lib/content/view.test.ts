import { describe, expect, it } from 'vitest';
import { applyReview, type ItemState } from '../decay/model.ts';
import { Exercise, Pattern } from './schemas.ts';
import {
  cellParse,
  dictionaryTail,
  exerciseGreek,
  lessonState,
  lessonVitality,
  lettersIn,
  patternCells,
  reviewFirst,
  asksForReading,
  lessonItemKeys,
  lessonProgress,
  resumeLesson,
  shuffle,
  theoryPatterns,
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

const DAY = 86_400_000;
const T0 = Date.UTC(2027, 0, 1);
/** An item learned at `at`, then reviewed `times` more times each just as it fades. */
function learned(at: number, times = 0): ItemState {
  let s = applyReview(null, { result: 'correct', at });
  for (let i = 0; i < times; i++) {
    s = applyReview(s, { result: 'correct', at: s.lastSeen + s.tau });
  }
  return s;
}

describe('lesson state', () => {
  const keys = ['letter:alpha', 'letter:beta', 'lemma:logos'];
  const at = (state: ItemState) => new Map(keys.map((k) => [k, state]));

  it('averages the vitality of the items', () => {
    const items = new Map([
      ['letter:alpha', learned(T0)],
      ['letter:beta', learned(T0)],
    ]);
    expect(lessonVitality(lesson, items, T0)).toBeCloseTo(2 / 3);
  });

  it('follows progress, then vitality', () => {
    expect(lessonState(lesson, new Map(), T0)).toBe('todo');
    expect(lessonState(lesson, new Map([['letter:alpha', learned(T0)]]), T0)).toBe('started');
    expect(lessonState(lesson, at(learned(T0)), T0)).toBe('vivid');
    expect(lessonState(lesson, at(learned(T0 - DAY / 2)), T0)).toBe('fading');
    expect(lessonState(lesson, at(learned(T0 - 5 * DAY)), T0)).toBe('almost-gone');
  });

  it('is consolidated once every item lasts a month, until it fades far', () => {
    const strong = learned(T0, 6);
    expect(strong.tau).toBeGreaterThanOrEqual(30 * DAY);
    const now = strong.lastSeen;
    expect(lessonState(lesson, at(strong), now + 14 * DAY)).toBe('consolidated');
    expect(lessonState(lesson, at(strong), now + 1.5 * strong.tau)).toBe('faint');
    // One weak item is enough to keep the lesson from being consolidated.
    const mixed = new Map([...at(strong), ['lemma:logos', learned(now)]]);
    expect(lessonState(lesson, mixed, now + 14 * DAY)).not.toBe('consolidated');
  });

  it('asks to review the faintest complete lesson, never a consolidated one', () => {
    const a = { id: 'a', letterIds: ['alpha'], lemmaIds: [] };
    const b = { id: 'b', letterIds: [], lemmaIds: ['logos'] };
    const c = { id: 'c', letterIds: [], lemmaIds: ['theos', 'oikos'] };
    const items = new Map([
      ['letter:alpha', learned(T0 - 2 * DAY)],
      ['lemma:logos', learned(T0 - DAY)],
      ['lemma:theos', learned(T0 - 3 * DAY)], // c is only started
    ]);
    expect(reviewFirst([a, b, c], items, T0)).toBe(a);
    expect(reviewFirst([b], new Map([['lemma:logos', learned(T0)]]), T0)).toBeNull();
    const strong = learned(T0, 6);
    expect(reviewFirst([a], new Map([['letter:alpha', strong]]), strong.lastSeen + 20 * DAY)).toBeNull();
  });
});

describe('letters read in an exercise', () => {
  const letters = [
    { id: 'alpha', lower: 'α' },
    { id: 'theta', lower: 'θ' },
    { id: 'sigma', lower: 'σ', lowerFinal: 'ς' },
    { id: 'omega', lower: 'ω' },
  ];

  it('finds letters under accents, breathings and capitals', () => {
    expect(lettersIn(['ᾍδης', 'Θεός'], letters)).toEqual(['alpha', 'theta', 'sigma']);
    expect(lettersIn([], letters)).toEqual([]);
  });

  it('reads the Greek of each exercise type, with the answer in place', () => {
    const refs = [{ itemType: 'lemma', itemId: 'x' }];
    const ex = (e: Record<string, unknown>) => Exercise.parse({ id: 'x', prompt: 'p', itemRefs: refs, ...e });
    const data = {
      letters: {},
      lemmas: { x: { greek: 'λόγος' } },
      patterns: {},
    } as unknown as Parameters<typeof exerciseGreek>[1];
    expect(exerciseGreek(ex({ type: 'read-greek', greek: 'θεός', answers: ['god'] }), data)).toEqual(['θεός']);
    expect(
      exerciseGreek(ex({ type: 'fill-ending', text: 'τὸν λόγ[[ον]] βλέπει.', distractors: ['ος'] }), data),
    ).toEqual(['τὸν λόγον βλέπει.']);
    expect(
      exerciseGreek(
        ex({ type: 'inflect', greek: 'λύω', parse: { person: '3' }, forms: ['λύουσιν', 'λύουσι'] }),
        data,
      ),
    ).toEqual(['λύω', 'λύουσιν']);
    expect(
      exerciseGreek(ex({ type: 'order-words', words: ['ὁ', 'λόγος'], translation: 't' }), data),
    ).toEqual(['ὁ', 'λόγος']);
    expect(
      exerciseGreek(ex({ type: 'translate', source: 'ὁ θεός', direction: 'grc-en', answers: ['the god'] }), data),
    ).toEqual(['ὁ θεός']);
    expect(
      exerciseGreek(ex({ type: 'translate', source: 'the god', direction: 'en-grc', answers: ['ὁ θεός'] }), data),
    ).toEqual(['ὁ θεός']);
    expect(
      exerciseGreek(Exercise.parse({ id: 'm', prompt: 'p', type: 'match', pairs: [...refs, ...refs] }), data),
    ).toEqual(['λόγος', 'λόγος']);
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

describe('theoryPatterns', () => {
  const lesson = { patternIds: ['taught'] };
  const read = (answers: string[], itemId?: string) =>
    Exercise.parse({
      id: 'e',
      type: 'read-greek',
      prompt: 'p',
      greek: 'λόγος',
      answers,
      itemRefs: [itemId ? { itemType: 'pattern', itemId } : { itemType: 'lemma', itemId: 'logos' }],
    });

  it('offers the patterns an exercise practises, or else those of the lesson', () => {
    expect(theoryPatterns(read(['word'], 'earlier'), lesson)).toEqual(['earlier']);
    expect(theoryPatterns(read(['word']), lesson)).toEqual(['taught']);
  });

  it('offers none for matching words or reading Greek aloud', () => {
    const pairs = [
      { itemType: 'lemma', itemId: 'a' },
      { itemType: 'lemma', itemId: 'b' },
    ];
    const match = Exercise.parse({ id: 'm', type: 'match', prompt: 'p', pairs });
    expect(theoryPatterns(match, lesson)).toEqual([]);
    expect(theoryPatterns(read(['logos']), lesson)).toEqual([]);
  });
});
