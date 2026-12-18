import { describe, expect, it } from 'vitest';
import { Exercise, Pattern, type Lemma, type Letter } from '../content/schemas.ts';
import type { ItemData } from '../content/view.ts';
import { applyReview, type ItemState } from '../decay/model.ts';
import { buildReviewSession, lettersToReinforce, pickForReview } from './review.ts';

const DAY = 86_400_000;
const T0 = Date.UTC(2027, 0, 1);
const learned = (at: number): ItemState => applyReview(null, { result: 'correct', at });

const lemma = (id: string, gloss: string, pos: Lemma['pos'] = 'noun'): Lemma => ({
  id,
  greek: 'λόγος',
  translit: 'logos',
  gloss,
  pos,
  derivatives: [],
  stage: 0,
  forms: [],
  tags: [],
});
const letter = (id: string, lower: string, translit: string): Letter => ({
  id,
  order: 1,
  upper: lower.toUpperCase(),
  lower,
  name: { greek: lower, translit: id },
  sound: translit,
  translit,
});

const declension = Pattern.parse({
  id: 'second-declension',
  stage: 1,
  title: 'Second declension',
  explanation: 'Nouns like λόγος.',
  table: {
    columns: ['singular', 'plural'],
    rows: [
      { label: 'nom.', forms: ['λόγος', 'λόγοι'] },
      { label: 'acc.', forms: ['λόγον', 'λόγους'] },
    ],
  },
});
const content = {
  patterns: [declension],
  letters: [
    letter('alpha', 'α', 'a'),
    letter('beta', 'β', 'b'),
    letter('gamma', 'γ', 'g'),
    letter('delta', 'δ', 'd'),
  ],
  lemmas: [
    lemma('logos', 'word'),
    lemma('theos', 'god'),
    lemma('oikos', 'house'),
    lemma('hippos', 'horse'),
    lemma('lego', 'I say', 'verb'),
  ],
};
const prompts = {
  title: 'Review',
  objective: 'Bring back what is fading',
  meaning: 'Meaning?',
  sound: 'Sound?',
  form: (title: string) => `${title}: form?`,
};

describe('pickForReview', () => {
  const items = new Map<string, ItemState>([
    ['lemma:logos', learned(T0 - 3 * DAY)], // ≈ 5%
    ['lemma:theos', learned(T0 - DAY)], // ≈ 37%
    ['lemma:oikos', learned(T0)], // 100%: not fading
    ['letter:alpha', learned(T0 - 2 * DAY)], // ≈ 14%
  ]);

  it('takes fading items only, faintest first', () => {
    expect(pickForReview(items, T0)).toEqual(['lemma:logos', 'letter:alpha', 'lemma:theos']);
  });
  it('respects the session size', () => {
    expect(pickForReview(items, T0, 2)).toEqual(['lemma:logos', 'letter:alpha']);
  });
  it('is empty when nothing is fading', () => {
    expect(pickForReview(new Map([['lemma:oikos', learned(T0)]]), T0)).toEqual([]);
  });
  it('never reviews steps of the oracle game, however old', () => {
    const withOracle = new Map([...items, ['oracle:vestibule-mouth', learned(T0 - 30 * DAY)]]);
    expect(pickForReview(withOracle, T0)).toEqual(['lemma:logos', 'letter:alpha', 'lemma:theos']);
  });
  it('keeps to the given items (one lesson)', () => {
    const only = new Set(['lemma:theos', 'lemma:oikos', 'letter:alpha']);
    expect(pickForReview(items, T0, 10, 0.7, only)).toEqual(['letter:alpha', 'lemma:theos']);
    // A lesson review with nothing fading still has its weakest items to offer.
    expect(pickForReview(items, T0, 10, Infinity, only)).toEqual([
      'letter:alpha',
      'lemma:theos',
      'lemma:oikos',
    ]);
  });
});

describe('lettersToReinforce', () => {
  const data: ItemData = {
    letters: Object.fromEntries(
      [
        letter('lambda', 'λ', 'l'),
        letter('omicron', 'ο', 'o'),
        letter('gamma', 'γ', 'g'),
        { ...letter('sigma', 'σ', 's'), lowerFinal: 'ς' },
        letter('theta', 'θ', 'th'),
      ].map((l) => [l.id, l]),
    ),
    lemmas: {},
    patterns: {},
  };
  const read = Exercise.parse({
    id: 'r',
    type: 'read-greek',
    prompt: 'p',
    greek: 'λόγος',
    answers: ['word'],
    itemRefs: [{ itemType: 'lemma', itemId: 'logos' }],
  });
  const met = (...ids: string[]) => new Map(ids.map((id) => [`letter:${id}`, { reviews: 1 }]));
  const all = met('lambda', 'omicron', 'gamma', 'sigma', 'theta');

  it('reinforces the letters read, when every answer is right', () => {
    expect(lettersToReinforce(read, { 'lemma:logos': true }, data, all, new Set())).toEqual([
      'lambda',
      'omicron',
      'gamma',
      'sigma',
    ]);
  });
  it('reinforces nothing after a mistake', () => {
    expect(lettersToReinforce(read, { 'lemma:logos': false }, data, all, new Set())).toEqual([]);
  });
  it('only reinforces letters already met, once per session', () => {
    expect(
      lettersToReinforce(
        read,
        { 'lemma:logos': true },
        data,
        met('lambda', 'gamma'),
        new Set(['gamma']),
      ),
    ).toEqual(['lambda']);
  });
  it('leaves out the letters the exercise reviews anyway', () => {
    const sound = Exercise.parse({
      id: 's',
      type: 'read-greek',
      prompt: 'p',
      greek: 'θ',
      answers: ['th'],
      itemRefs: [{ itemType: 'letter', itemId: 'theta' }],
    });
    expect(lettersToReinforce(sound, { 'letter:theta': true }, data, all, new Set())).toEqual([]);
  });
});

describe('buildReviewSession', () => {
  const seq = () => {
    let i = 0;
    return () => (i = (i * 9301 + 49297) % 233280) / 233280;
  };

  it('asks the meaning of words and the sound of letters, in order', () => {
    const s = buildReviewSession(['lemma:logos', 'letter:beta'], content, prompts, seq());
    expect(s.exercises.map((e) => e.id)).toEqual(['review-logos', 'review-beta']);
    const [word, sound] = s.exercises;
    expect(word).toMatchObject({ type: 'read-greek', prompt: 'Meaning?', answers: ['word'] });
    expect(sound).toMatchObject({ prompt: 'Sound?', greek: 'β', answers: ['b'] });
    expect(s.lemmaIds).toEqual(['logos']);
    expect(s.letterIds).toEqual(['beta']);
  });

  it('draws three distinct distractors, never the answer, same part of speech first', () => {
    const s = buildReviewSession(['lemma:logos'], content, prompts, seq());
    const ex = s.exercises[0];
    if (ex?.type !== 'read-greek') throw new Error('expected read-greek');
    expect(ex.distractors).toHaveLength(3);
    expect(new Set(ex.distractors).size).toBe(3);
    expect(ex.distractors).not.toContain('word');
    expect(ex.distractors).not.toContain('I say'); // three nouns are available
  });

  it('fills up from other parts of speech when needed', () => {
    const s = buildReviewSession(['lemma:lego'], content, prompts, seq());
    const ex = s.exercises[0];
    if (ex?.type !== 'read-greek') throw new Error('expected read-greek');
    expect(ex.distractors).toHaveLength(3);
  });

  it('asks which form a cell of a pattern is, with the other cells as distractors', () => {
    const s = buildReviewSession(['pattern:second-declension'], content, prompts, seq());
    const ex = s.exercises[0];
    if (ex?.type !== 'read-greek') throw new Error('expected read-greek');
    expect(ex.prompt).toBe('Second declension: form?');
    const cells: Record<string, string> = {
      λόγος: 'nom. singular',
      λόγοι: 'nom. plural',
      λόγον: 'acc. singular',
      λόγους: 'acc. plural',
    };
    expect(ex.answers).toEqual([cells[ex.greek]]);
    expect(new Set([...ex.answers, ...ex.distractors])).toEqual(new Set(Object.values(cells)));
    expect(ex.itemRefs).toEqual([{ itemType: 'pattern', itemId: 'second-declension' }]);
    expect(s.patternIds).toEqual(['second-declension']);
  });

  it('asks a parse of the cell when the pattern gives parse codes, offering only its values', () => {
    const coded = Pattern.parse({
      ...declension,
      id: 'coded',
      table: {
        columns: ['singular', 'plural'],
        columnParse: [{ number: 'sg' }, { number: 'pl' }],
        rows: [
          { label: 'nom.', parse: { case: 'nom' }, forms: ['λόγος', 'λόγοι'] },
          { label: 'acc.', parse: { case: 'acc' }, forms: ['λόγον', 'λόγους'] },
        ],
      },
    });
    const s = buildReviewSession(
      ['pattern:coded'],
      { ...content, patterns: [coded] },
      prompts,
      seq(),
    );
    const ex = s.exercises[0];
    if (ex?.type !== 'parse') throw new Error('expected parse');
    const answers: Record<string, object> = {
      λόγος: { case: 'nom', number: 'sg' },
      λόγοι: { case: 'nom', number: 'pl' },
      λόγον: { case: 'acc', number: 'sg' },
      λόγους: { case: 'acc', number: 'pl' },
    };
    expect(ex.answer).toEqual(answers[ex.greek]);
    expect(ex.choices).toEqual({ case: ['nom', 'acc'], number: ['sg', 'pl'] });
    expect(ex.prompt).toBe('Second declension: form?');
  });

  it('skips items that are no longer in the course', () => {
    const s = buildReviewSession(['lemma:gone', 'letter:alpha'], content, prompts, seq());
    expect(s.exercises.map((e) => e.id)).toEqual(['review-alpha']);
    expect(s.lemmaIds).toEqual([]);
  });
});
