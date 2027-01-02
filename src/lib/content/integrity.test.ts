import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { checkIntegrity } from './integrity.ts';
import { readContent, type Content } from './load.ts';
import { Lemma, Lesson, Pattern, Practice, Theory } from './schemas.ts';

const alpha = {
  id: 'alpha',
  order: 1,
  upper: 'Α',
  lower: 'α',
  name: { greek: 'ἄλφα', translit: 'alpha' },
  sound: 'a',
  translit: 'a',
};

function content(partial: Partial<Content>): Content {
  return { letters: [alpha], lemmas: [], lessons: [], practices: [], patterns: [], theory: [], fragments: [], stages: [], ...partial };
}

const logos = Lemma.parse({
  id: 'logos',
  greek: 'λόγος',
  translit: 'logos',
  gloss: 'word',
  pos: 'noun',
  genitive: 'λόγου',
  gender: 'm',
  stage: 0,
});

describe('checkIntegrity', () => {
  it('accepts consistent content', () => {
    expect(checkIntegrity(content({ lemmas: [logos] }))).toEqual([]);
  });

  it('reports duplicate ids', () => {
    expect(checkIntegrity(content({ lemmas: [logos, logos] }))).toContain(
      'duplicate lemma id: logos',
    );
  });

  it('reports a translit that does not follow the scheme', () => {
    const bad = { ...logos, translit: 'loghos' };
    expect(checkIntegrity(content({ lemmas: [bad] }))).toEqual([
      'lemma logos: translit "loghos", expected "logos"',
    ]);
  });

  it('reports unknown references in lessons and exercises', () => {
    const lesson = Lesson.parse({
      id: 'l1',
      order: 1,
      title: 'One',
      objectives: ['x'],
      letterIds: ['beta'],
      exercises: [
        {
          id: 'e1',
          type: 'match',
          prompt: 'Match',
          pairs: [
            { itemType: 'letter', itemId: 'alpha' },
            { itemType: 'lemma', itemId: 'anthropos' },
          ],
        },
      ],
    });
    expect(checkIntegrity(content({ lessons: [lesson] }))).toEqual([
      'lesson l1: unknown letter "beta"',
      'lesson l1 / exercise e1: unknown lemma "anthropos"',
    ]);
  });
});

describe('stages', () => {
  const stage = (id: string, number: number, from: number, to: number) => ({
    id,
    number,
    title: id,
    lessons: { from, to },
    topics: ['topic'],
    reading: 'reading',
  });

  it('accepts ranges that follow each other from lesson 1', () => {
    expect(checkIntegrity(content({ stages: [stage('a', 0, 1, 8), stage('b', 1, 9, 30)] }))).toEqual(
      [],
    );
  });

  it('reports gaps, overlaps and reversed ranges', () => {
    const stages = [stage('a', 0, 2, 8), stage('b', 1, 8, 30), stage('c', 2, 31, 30)];
    expect(checkIntegrity(content({ stages }))).toEqual([
      'stage a: starts at lesson 2, expected 1',
      'stage b: starts at lesson 8, expected 9',
      'stage c: ends at lesson 30, before it starts',
    ]);
  });
});

describe('lemma fields', () => {
  const base = { id: 'x', greek: 'λέγω', translit: 'legō', gloss: 'say', stage: 0 };
  const errors = (raw: object) => {
    const r = Lemma.safeParse(raw);
    return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
  };

  it('requires genitive and gender on nouns, and only on nouns', () => {
    expect(errors({ ...base, pos: 'noun' })).toEqual([
      'genitive: nouns need a genitive',
      'gender: nouns need a gender',
    ]);
    expect(errors({ ...base, pos: 'verb', genitive: 'λόγου', gender: 'm' })).toEqual([
      'genitive: only nouns have a genitive',
      'gender: only nouns have a gender',
    ]);
  });

  it('accepts partial principal parts on verbs, starting from the lemma', () => {
    expect(errors({ ...base, pos: 'verb', principalParts: { present: 'λέγω', future: 'λέξω' } })).toEqual([]);
    expect(errors({ ...base, pos: 'verb', principalParts: { present: 'γράφω' } })).toEqual([
      'principalParts: the present must be the lemma itself',
    ]);
    expect(errors({ ...base, pos: 'adv', principalParts: {} })).toEqual([
      'principalParts: only verbs have principal parts',
    ]);
    expect(errors({ ...base, pos: 'verb', principalParts: { pluperfect: 'x' } })).not.toEqual([]);
  });

  it('checks the stage against the lesson that introduces the lemma', () => {
    const stages = [
      { id: 'a', number: 0, title: 'a', lessons: { from: 1, to: 8 }, topics: ['t'], reading: 'r' },
      { id: 'b', number: 1, title: 'b', lessons: { from: 9, to: 30 }, topics: ['t'], reading: 'r' },
    ];
    const lesson = (order: number) =>
      Lesson.parse({
        id: `l${order}`,
        order,
        title: 'L',
        objectives: ['x'],
        lemmaIds: ['logos'],
        exercises: [{ id: `e${order}`, type: 'match', prompt: 'M', pairs: [
          { itemType: 'letter', itemId: 'alpha' },
          { itemType: 'lemma', itemId: 'logos' },
        ] }],
      });
    // Reviewed again in lesson 9, introduced in lesson 2: stage 0.
    expect(checkIntegrity(content({ stages, lemmas: [logos], lessons: [lesson(9), lesson(2)] }))).toEqual([]);
    expect(checkIntegrity(content({ stages, lemmas: [logos], lessons: [lesson(9)] }))).toEqual([
      'lemma logos: stage 0, but lesson 9 introduces it in stage 1',
    ]);
    expect(checkIntegrity(content({ stages, lemmas: [{ ...logos, stage: 5 }] }))).toEqual([
      'lemma logos: unknown stage 5',
    ]);
  });
});

describe('patterns', () => {
  const pattern = (id: string, related: string[] = []) =>
    Pattern.parse({
      id,
      stage: 0,
      title: id,
      explanation: 'x',
      table: { columns: ['singular'], rows: [{ label: 'nom.', forms: ['λόγος'] }] },
      related,
    });

  it('needs one form per column in every row', () => {
    const r = Pattern.safeParse({
      id: 'p',
      stage: 0,
      title: 'P',
      explanation: 'x',
      table: { columns: ['singular', 'plural'], rows: [{ label: 'nom.', forms: ['λόγος'] }] },
    });
    expect(r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`)).toEqual([
      'table.rows.0.forms: expected 2 form(s), one per column',
    ]);
  });

  it('checks parse codes: one per column, all rows or none, no overlap', () => {
    const r = Pattern.safeParse({
      id: 'p',
      stage: 0,
      title: 'P',
      explanation: 'x',
      table: {
        columns: ['singular', 'plural'],
        columnParse: [{ number: 'sg' }],
        rows: [
          { label: 'nom.', parse: { case: 'nom', number: 'sg' }, forms: ['λόγος', 'λόγοι'] },
          { label: 'acc.', forms: ['λόγον', 'λόγους'] },
        ],
      },
    });
    expect(r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`)).toEqual([
      'table.columnParse: expected 2 entr(ies), one per column',
      'table.rows: give parse codes to every row or to none',
      'table.rows.0.parse: number also set by column 1',
    ]);
  });

  it('checks related patterns and pattern references', () => {
    const lesson = Lesson.parse({
      id: 'l1',
      order: 1,
      title: 'One',
      objectives: ['x'],
      patternIds: ['a', 'missing'],
      exercises: [
        {
          id: 'e1',
          type: 'read-greek',
          prompt: 'Read',
          greek: 'λόγος',
          answers: ['logos'],
          itemRefs: [{ itemType: 'pattern', itemId: 'a' }],
        },
        {
          id: 'e2',
          type: 'match',
          prompt: 'Match',
          pairs: [
            { itemType: 'pattern', itemId: 'a' },
            { itemType: 'letter', itemId: 'alpha' },
          ],
        },
      ],
    });
    expect(
      checkIntegrity(content({ patterns: [pattern('a', ['b', 'a']), pattern('a')], lessons: [lesson] })),
    ).toEqual([
      'duplicate pattern id: a',
      'lesson l1: unknown pattern "missing"',
      'lesson l1 / exercise e2: a match cannot pair patterns',
      'pattern a: unknown related pattern "b"',
      'pattern a: related to itself',
    ]);
  });
});

describe('theory', () => {
  const theory = (id: string, greek: string) =>
    Theory.parse({ id, sections: [{ title: 'T', text: 'x', examples: [{ greek, translation: 'y' }] }] });

  it('reports an unknown pattern, and an example that is the sentence of an exercise', () => {
    const lesson = Lesson.parse({
      id: 'l1',
      order: 1,
      title: 'One',
      objectives: ['x'],
      exercises: [
        {
          id: 'fill',
          type: 'fill-ending',
          prompt: 'p',
          text: 'ὁ λόγ[[ος]]',
          distractors: ['ον'],
          itemRefs: [{ itemType: 'lemma', itemId: 'logos' }],
        },
      ],
    });
    expect(
      checkIntegrity(content({ lemmas: [logos], lessons: [lesson], theory: [theory('gone', 'ὁ λόγος')] })),
    ).toEqual(['theory gone: unknown pattern', 'theory gone: "ὁ λόγος" is the sentence of exercise fill']);
  });

  it('rejects a mark that is not in the example', () => {
    const examples = [{ greek: 'ὁ λόγος', mark: 'τὸν', translation: 'y' }];
    expect(Theory.safeParse({ id: 'a', sections: [{ title: 'T', text: 'x', examples }] }).success).toBe(false);
  });
});

describe('repository content', () => {
  it('is valid', () => {
    const { content: c, problems } = readContent(resolve(import.meta.dirname, '../../../content'));
    expect([...problems, ...checkIntegrity(c)]).toEqual([]);
    expect(c.letters).toHaveLength(24);
  });

  it('keeps a practice to what the lessons up to its own have taught', () => {
    const theos = Lemma.parse({ ...logos, id: 'theos', greek: 'θεός', translit: 'theos', genitive: 'θεοῦ' });
    const endings = Pattern.parse({
      id: 'endings',
      stage: 0,
      title: 't',
      explanation: 'e',
      table: { columns: ['c'], rows: [{ label: 'r', forms: ['λόγος'] }] },
    });
    const exercise = (id: string, itemId: string) => ({
      id,
      type: 'read-greek',
      prompt: 'p',
      greek: 'λόγος',
      answers: ['word'],
      itemRefs: [{ itemType: 'lemma', itemId }],
    });
    const lesson = (id: string, order: number, lemma: string, patternIds: string[]) =>
      Lesson.parse({
        id,
        order,
        title: id,
        objectives: ['x'],
        lemmaIds: [lemma],
        patternIds,
        exercises: [exercise(`${id}-e`, lemma)],
      });
    const practice = (after: string, itemId: string, id = 'extra') =>
      Practice.parse({
        id,
        after,
        title: 'Extra',
        objectives: ['x'],
        patternIds: ['endings'],
        exercises: [exercise(`${id}-e`, itemId)],
      });
    const check = (p: Practice) =>
      checkIntegrity(
        content({
          lemmas: [logos, theos],
          patterns: [endings],
          lessons: [lesson('one', 1, 'logos', ['endings']), lesson('two', 2, 'theos', [])],
          practices: [p],
        }),
      );
    expect(check(practice('one', 'logos'))).toEqual([]);
    expect(check(practice('two', 'theos'))).toEqual([]);
    expect(check(practice('one', 'theos'))).toEqual([
      'practice extra / exercise extra-e: lemma "theos" is not taught by lesson 1',
    ]);
    expect(check(practice('three', 'logos'))).toEqual(['practice extra: unknown lesson "three"']);
    expect(check(practice('one', 'logos', 'two'))).toContain('duplicate lesson id: two');
  });
});
