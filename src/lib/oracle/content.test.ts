import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../content/integrity.ts';
import { readContent, type Content } from '../content/load.ts';
import { Lemma, Lesson } from '../content/schemas.ts';
import { localize, readTranslation } from '../content/localize.ts';
import { checkOracle, localizeOracle } from './content.ts';
import { readOracle, readOracleTranslation } from './load.ts';
import { OracleFile, type Oracle, type OracleTranslation, type Scene } from './schemas.ts';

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

const picture = { alt: 'A lamp', figures: [{ name: 'lamp', x: 200 }] };
const base = {
  offerings: [
    { id: 'lamp', drawing: 'lamp', name: 'A lamp', greek: 'λύχνος', note: 'Clay.' },
    { id: 'owl', drawing: 'owl', name: 'An owl', greek: 'γλαῦξ', note: 'Silver.' },
  ],
  chapters: [
    {
      id: 'c1',
      number: 1,
      unlockAfter: 'two',
      title: 'First',
      scenes: [
        {
          id: 'start',
          title: 'Start',
          picture,
          text: ['It says:'],
          words: [
            { greek: 'ἀεὶ', lemma: 'aei', gloss: 'always' },
            { greek: 'ναί.', lemma: 'nai', gloss: 'yes' },
          ],
          key: 0,
          means: 'Always yes.',
          ask: 'What do you do?',
          options: [
            { text: 'Say no', to: 'oops' },
            { text: 'Say yes', to: 'door', right: true },
          ],
        },
        { id: 'oops', detour: true, title: 'Oops', picture, text: ['No.'] },
        { id: 'door', title: 'Door', picture, text: ['Open.'], next: 'question' },
        {
          id: 'question',
          title: 'Question',
          picture,
          text: ['Well?'],
          ask: 'What do you answer?',
          options: [
            { greek: 'ναί.', lemma: 'nai', text: 'Yes.', to: 'end-a' },
            { greek: 'ἀεί.', lemma: 'aei', text: 'Always.', to: 'end-b' },
          ],
        },
        { id: 'end-a', title: 'A', text: ['Yes.'], ending: { id: 'c1-a', offering: 'lamp' } },
        { id: 'end-b', title: 'B', text: ['Always.'], ending: { id: 'c1-b', offering: 'owl' } },
      ],
    },
  ],
};
const good = OracleFile.parse(base);
/** The value, which the test knows is there. */
function must<T>(x: T | undefined): T {
  if (x === undefined) throw new Error('missing in test data');
  return x;
}
/** The good content with something changed. */
const edit = (fn: (scene: (id: string) => Scene, o: Oracle) => void): Oracle => {
  const copy = structuredClone(good);
  fn((id) => must(must(copy.chapters[0]).scenes.find((s) => s.id === id)), copy);
  return copy;
};

describe('checkOracle', () => {
  it('accepts consistent content', () => {
    expect(checkOracle(good, content)).toEqual([]);
  });

  it('reports unknown lessons, offerings and lemmas', () => {
    const bad = edit((scene) => {
      must(scene('end-a').ending).offering = 'nope';
      must(must(scene('start').words)[0]).lemma = 'nope';
    });
    expect(checkOracle(bad, content)).toEqual([
      'oracle offering lamp: no ending gives it',
      'oracle ending c1-a: unknown offering "nope"',
      'oracle chapter c1 / start: unknown lemma "nope"',
    ]);
    const noLesson = edit((_, o) => {
      must(o.chapters[0]).unlockAfter = 'nope';
    });
    expect(checkOracle(noLesson, content)).toEqual(['oracle chapter c1: unknown lesson "nope"']);
  });

  it('reports words its lesson has not taught yet, in sentences and in answers', () => {
    const bad = edit((_, o) => {
      must(o.chapters[0]).unlockAfter = 'one';
    });
    expect(checkOracle(bad, content)).toEqual([
      'oracle chapter c1 / start: lemma "aei" is not taught by lesson 1',
      'oracle chapter c1 / question: lemma "aei" is not taught by lesson 1',
    ]);
  });

  it('reports a path that goes back to an earlier lesson', () => {
    const bad = edit((_, o) => {
      o.chapters.push({ ...must(o.chapters[0]), id: 'c2', number: 2, unlockAfter: 'one' });
    });
    expect(checkOracle(bad, content)).toContain(
      'oracle chapter c2: opens after lesson 1, before the one before it',
    );
  });

  it('reports endings with the same id or gift', () => {
    const bad = edit((scene) => {
      scene('end-b').ending = { id: 'c1-a', offering: 'lamp' };
    });
    expect(checkOracle(bad, content)).toEqual(
      expect.arrayContaining([
        'duplicate oracle ending id: c1-a',
        'duplicate oracle offering given by id: lamp',
      ]),
    );
  });

  it('reports a sentence whose choices do not work', () => {
    const bad = edit((scene) => {
      must(must(scene('start').options)[0]).to = 'door';
      scene('start').key = 5;
    });
    expect(checkOracle(bad, content)).toEqual([
      'oracle chapter c1 / start: key is not one of the words',
      'oracle chapter c1 / start: option to "door": a wrong choice leads to a detour, the right one does not',
      'oracle chapter c1 / oops: no scene leads here',
    ]);
  });

  it('reports dead ends, loops and scenes that do not exist', () => {
    const dead = edit((scene) => {
      delete scene('end-a').ending;
      scene('door').next = 'nowhere';
    });
    expect(checkOracle(dead, content)).toEqual(
      expect.arrayContaining([
        'oracle chapter c1 / end-a: needs exactly one of options, next, detour and ending',
        'oracle chapter c1 / door: unknown scene "nowhere"',
      ]),
    );
    const loop = edit((scene) => {
      scene('door').next = 'start';
    });
    expect(checkOracle(loop, content)).toContain('oracle chapter c1 / start: the story loops');
  });
});

describe('localizeOracle', () => {
  const tr: OracleTranslation = {
    offerings: {
      lamp: { name: 'Una lucerna', note: 'Argilla.' },
      owl: { name: 'Una civetta', note: 'Argento.' },
    },
    chapters: {
      c1: {
        title: 'Primo',
        scenes: {
          start: {
            title: 'Inizio',
            alt: 'Una lucerna',
            text: ['Dice:'],
            gloss: ['sempre', 'sì'],
            means: 'Sempre sì.',
            ask: 'Che fai?',
            options: ['Dici no', 'Dici sì'],
          },
          oops: { title: 'Ops', alt: 'Una lucerna', text: ['No.'] },
          door: { title: 'Porta', alt: 'Una lucerna', text: ['Aperta.'] },
          question: {
            title: 'Domanda',
            alt: 'Una lucerna',
            text: ['Allora?'],
            ask: 'Che rispondi?',
            options: ['Sì.', 'Sempre.'],
          },
          'end-a': { title: 'A', text: ['Sì.'] },
          'end-b': { title: 'B', text: ['Sempre.'] },
        },
      },
    },
  };

  it('translates the text and keeps the Greek and the story', () => {
    const { oracle, problems } = localizeOracle(good, tr, 'it');
    expect(problems).toEqual([]);
    expect(oracle.offerings[0]).toMatchObject({ name: 'Una lucerna', greek: 'λύχνος' });
    expect(oracle.chapters[0]?.scenes[0]).toMatchObject({
      title: 'Inizio',
      picture: { alt: 'Una lucerna' },
      words: [
        { greek: 'ἀεὶ', gloss: 'sempre' },
        { greek: 'ναί.', gloss: 'sì' },
      ],
      means: 'Sempre sì.',
      options: [
        { text: 'Dici no', to: 'oops' },
        { text: 'Dici sì', to: 'door', right: true },
      ],
    });
  });

  it('reports what is missing or out of place', () => {
    const bad = structuredClone(tr);
    const scenes = must(bad.chapters.c1).scenes;
    must(scenes.start).gloss = ['sempre'];
    delete must(scenes.start).means;
    delete scenes['end-a'];
    scenes.extra = { title: 'x', text: ['y'] };
    delete bad.offerings.owl;
    expect(localizeOracle(good, bad, 'it').problems).toEqual([
      'it: oracle offering owl: missing',
      'it: oracle chapter c1 scenes: unknown id "extra"',
      'it: oracle chapter c1 / start: expects 2 gloss(es), got 1',
      'it: oracle chapter c1 / start: expects 1 means, got 0',
      'it: oracle chapter c1 / end-a: missing',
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
    expect(oracle.chapters.length).toBeGreaterThan(0);
  });
});
