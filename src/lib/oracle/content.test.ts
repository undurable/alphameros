import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../content/integrity.ts';
import { readContent, type Content } from '../content/load.ts';
import { Lemma, Lesson } from '../content/schemas.ts';
import { localize, readTranslation } from '../content/localize.ts';
import { checkOracle, localizeOracle } from './content.ts';
import { readOracle, readOracleTranslation } from './load.ts';
import { OracleFile, type Oracle, type OracleTranslation } from './schemas.ts';

const lemma = (id: string, greek: string, translit: string) =>
  Lemma.parse({ id, greek, translit, gloss: id, pos: 'adv', stage: 0 });
const lesson = (id: string, order: number, lemmaIds: string[]) =>
  Lesson.parse({
    id,
    order,
    title: id,
    objectives: ['x'],
    lemmaIds,
    exercises: [
      {
        id: `${id}-e`,
        type: 'read-greek',
        prompt: 'p',
        greek: 'ναί',
        answers: ['yes'],
        itemRefs: [{ itemType: 'lemma', itemId: lemmaIds[0] }],
      },
    ],
  });

const content: Content = {
  letters: [],
  lemmas: [lemma('nai', 'ναί', 'nai'), lemma('aei', 'ἀεί', 'aei')],
  lessons: [lesson('one', 1, ['nai']), lesson('two', 2, ['aei'])],
  practices: [],
  patterns: [],
  theory: [],
  fragments: [],
  stages: [],
};

const base = {
  acts: [
    {
      id: 'act',
      number: 1,
      title: 'Act',
      intro: 'In.',
      finale: { id: 'act-end', prompt: 'Make the word', answer: ['ναί'], story: 'Yes.' },
    },
  ],
  offerings: [
    { id: 'lamp', name: 'A lamp', note: 'Clay.' },
    { id: 'owl', name: 'An owl', note: 'Silver.' },
    { id: 'cup', name: 'A cup', note: 'Bronze.' },
  ],
  tablets: [
    {
      id: 't1',
      order: 1,
      act: 'act',
      unlockAfter: 'one',
      title: 'First',
      puzzle: { type: 'transcribe', prompt: 'Read', text: 'go on' },
      story: 'Go.',
      reward: { offering: 'lamp', fragment: 'Ν' },
    },
    {
      id: 't2',
      order: 2,
      act: 'act',
      unlockAfter: 'one',
      title: 'Second',
      puzzle: { type: 'shift', prompt: 'Turn', word: 'ναί', shift: 2 },
      interpret: {
        id: 't2-interpret',
        type: 'read-greek',
        prompt: 'Meaning?',
        greek: 'ναί',
        answers: ['yes'],
        distractors: ['no'],
        itemRefs: [{ itemType: 'lemma', itemId: 'nai' }],
      },
      story: 'Yes.',
      reward: { offering: 'owl', fragment: 'Α' },
    },
    {
      id: 't3',
      order: 3,
      act: 'act',
      unlockAfter: 'two',
      title: 'Third',
      puzzle: { type: 'cryptogram', prompt: 'Letters', text: 'ἀεὶ ναί', given: ['Α'] },
      itemRefs: [{ itemType: 'lemma', itemId: 'aei' }],
      story: 'Always.',
      reward: { offering: 'cup', fragment: 'Ι' },
    },
  ],
};
const good = OracleFile.parse(base);
/** The value, which the test knows is there. */
function must<T>(x: T | undefined): T {
  if (x === undefined) throw new Error('missing in test data');
  return x;
}
const edit = (fn: (o: typeof base) => void): Oracle => {
  const copy = structuredClone(base);
  fn(copy);
  return OracleFile.parse(copy);
};

describe('checkOracle', () => {
  it('accepts consistent content', () => {
    expect(checkOracle(good, content)).toEqual([]);
  });

  it('reports unknown acts, lessons, offerings and items', () => {
    const bad = edit((o) => {
      const t = o.tablets[0] as (typeof o.tablets)[number] & { itemRefs?: unknown };
      t.act = 'nope';
      t.unlockAfter = 'nope';
      t.reward.offering = 'nope';
      (o.tablets[2] as { itemRefs: { itemType: string; itemId: string }[] }).itemRefs = [
        { itemType: 'lemma', itemId: 'nope' },
      ];
    });
    expect(checkOracle(bad, content)).toEqual(
      expect.arrayContaining([
        'oracle tablet t1: unknown act "nope"',
        'oracle tablet t1: unknown lesson "nope"',
        'oracle tablet t1: unknown offering "nope"',
        'oracle tablet t3: unknown lemma "nope"',
      ]),
    );
  });

  it('reports a tablet that needs a word its lesson has not taught yet', () => {
    const bad = edit((o) => {
      (o.tablets[2] as { unlockAfter: string }).unlockAfter = 'one';
    });
    expect(checkOracle(bad, content)).toContain(
      'oracle tablet t3: lemma "aei" is not taught by lesson 1',
    );
  });

  it('reports a path that goes back to an earlier lesson', () => {
    const bad = edit((o) => {
      (o.tablets[0] as { unlockAfter: string }).unlockAfter = 'two';
    });
    expect(checkOracle(bad, content)).toContain(
      'oracle tablet t2: opens after lesson 1, before the tablet before it',
    );
  });

  it('reports fragments that do not make the finale, and bad letters', () => {
    const bad = edit((o) => {
      must(o.tablets[0]).reward.fragment = 'Ω';
      (must(o.tablets[2]).puzzle as { given: string[] }).given = ['Ω', 'a'];
    });
    expect(checkOracle(bad, content)).toEqual([
      'oracle tablet t3: given letter "Ω" is not in the text',
      'oracle tablet t3: given letter "a" is not a Greek capital',
      "oracle act act / finale act-end: the act's fragments (Ω Α Ι) do not make ΝΑΙ",
    ]);
  });

  it('reports duplicate step ids and offerings given twice', () => {
    const bad = edit((o) => {
      must(o.tablets[1]).id = 'act-end';
      must(o.tablets[1]).reward.offering = 'lamp';
    });
    expect(checkOracle(bad, content)).toEqual(
      expect.arrayContaining([
        'duplicate oracle step id: act-end',
        'duplicate oracle offering given by id: lamp',
      ]),
    );
  });
});

describe('localizeOracle', () => {
  const tr: OracleTranslation = {
    acts: { act: { title: 'Atto', intro: 'Dentro.', finale: { prompt: 'Componi', story: 'Sì.' } } },
    offerings: {
      lamp: { name: 'Una lucerna', note: 'Argilla.' },
      owl: { name: 'Una civetta', note: 'Argento.' },
      cup: { name: 'Una coppa', note: 'Bronzo.' },
    },
    tablets: {
      t1: { title: 'Prima', story: 'Va’.', prompt: 'Leggi', text: 'vai avanti' },
      t2: {
        title: 'Seconda',
        story: 'Sì.',
        prompt: 'Gira',
        interpret: { prompt: 'Significato?', answers: ['sì'], distractors: ['no'] },
      },
      t3: { title: 'Terza', story: 'Sempre.', prompt: 'Lettere' },
    },
  };

  it('applies the translation, transcribe messages included', () => {
    const { oracle, problems } = localizeOracle(good, tr, 'it');
    expect(problems).toEqual([]);
    expect(oracle.acts[0]?.finale?.prompt).toBe('Componi');
    expect(oracle.acts[0]?.finale?.answer).toEqual(['ναί']);
    expect(oracle.tablets[0]?.puzzle).toMatchObject({
      type: 'transcribe',
      prompt: 'Leggi',
      text: 'vai avanti',
    });
    expect(oracle.tablets[1]?.interpret).toMatchObject({
      prompt: 'Significato?',
      answers: ['sì'],
      greek: 'ναί',
    });
  });

  it('reports what is missing or out of place', () => {
    const bad = structuredClone(tr);
    delete must(bad.tablets.t1).text;
    must(bad.tablets.t3).text = 'testo';
    must(bad.tablets.t2).interpret = { prompt: 'Significato?', answers: ['sì'] };
    delete bad.offerings.cup;
    bad.offerings.extra = { name: 'x', note: 'y' };
    expect(localizeOracle(good, bad, 'it').problems).toEqual([
      'it: oracle offering cup: missing',
      'it: oracle offerings: unknown id "extra"',
      'it: oracle tablet t1: missing text',
      'it: oracle tablet t2: interpret expects 1 distractor(s), got 0',
      'it: oracle tablet t3: only transcribe tablets have a text',
    ]);
  });
});

describe('the real oracle content', () => {
  it('is valid and fully translated', () => {
    const root = resolve(import.meta.dirname, '../../../content');
    const { content: course, problems } = readContent(root);
    problems.push(...checkIntegrity(course));
    const { oracle, problems: oracleProblems } = readOracle(root);
    problems.push(...oracleProblems, ...checkOracle(oracle, course));
    const { translation, problems: trProblems } = readOracleTranslation(root, 'it', oracle);
    problems.push(...trProblems, ...localizeOracle(oracle, translation, 'it').problems);
    // The Italian course content must also be complete for the game to be playable in Italian.
    const { translation: courseTr } = readTranslation(root, 'it');
    problems.push(...localize(course, courseTr, 'it').problems);
    expect(problems).toEqual([]);
    expect(oracle.tablets.length).toBeGreaterThan(0);
  });
});
