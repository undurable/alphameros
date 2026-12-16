import { describe, expect, it } from 'vitest';
import type { ItemLike } from '../content/view.ts';
import { OracleFile } from './schemas.ts';
import { oracleSteps, openStep, stepStates } from './steps.ts';

const tablet = (id: string, order: number, act: string, unlockAfter: string, fragment: string) => ({
  id,
  order,
  act,
  unlockAfter,
  title: id,
  puzzle: { type: 'transcribe', prompt: 'Read it', text: 'go' },
  story: 'A line.',
  reward: { offering: `gift-${id}`, fragment },
});

const oracle = OracleFile.parse({
  acts: [
    // Out of order on purpose: acts are played by number.
    { id: 'two', number: 2, title: 'Two', intro: 'Deeper.' },
    {
      id: 'one',
      number: 1,
      title: 'One',
      intro: 'The way in.',
      finale: { id: 'one-end', prompt: 'Put them together', answer: ['νύξ'], story: 'Done.' },
    },
  ],
  offerings: [{ id: 'gift-a', name: 'A lamp', note: 'Clay.' }],
  tablets: [
    tablet('b', 2, 'one', 'lesson-2', 'Υ'),
    tablet('a', 1, 'one', 'lesson-1', 'Ν'),
    tablet('c', 3, 'one', 'lesson-2', 'Ξ'),
    tablet('d', 4, 'two', 'lesson-3', 'ΛΟΓΟΣ'),
  ],
});

const lessons = [
  { id: 'lesson-1', letterIds: ['alpha'], lemmaIds: [], patternIds: [] },
  { id: 'lesson-2', letterIds: [], lemmaIds: ['logos', 'theos'], patternIds: [] },
  { id: 'lesson-3', letterIds: [], lemmaIds: ['nyx'], patternIds: [] },
];

const seen = (...keys: string[]): Map<string, ItemLike> =>
  new Map(keys.map((k) => [k, { reviews: 1 }]));

describe('oracleSteps', () => {
  it('plays each act by number: its tablets in order, then its finale', () => {
    expect(oracleSteps(oracle).map((s) => s.id)).toEqual(['a', 'b', 'c', 'one-end', 'd']);
  });
});

describe('stepStates', () => {
  const steps = oracleSteps(oracle);

  it('waits for the first lesson before anything opens', () => {
    expect(stepStates(steps, lessons, new Map())).toEqual([
      'waiting',
      'locked',
      'locked',
      'locked',
      'locked',
    ]);
    expect(openStep(steps, lessons, new Map())).toBeNull();
  });

  it('opens the first tablet once its lesson is complete', () => {
    const items = seen('letter:alpha');
    expect(stepStates(steps, lessons, items)[0]).toBe('open');
    expect(openStep(steps, lessons, items)?.id).toBe('a');
  });

  it('needs the whole lesson, not part of it', () => {
    const items = seen('letter:alpha', 'oracle:a', 'lemma:logos');
    expect(stepStates(steps, lessons, items).slice(0, 2)).toEqual(['solved', 'waiting']);
  });

  it('goes one step at a time, and opens the finale as soon as it is reached', () => {
    const all = ['letter:alpha', 'lemma:logos', 'lemma:theos', 'lemma:nyx'];
    expect(openStep(steps, lessons, seen(...all, 'oracle:a'))?.id).toBe('b');
    expect(stepStates(steps, lessons, seen(...all, 'oracle:a'))).toEqual([
      'solved',
      'open',
      'locked',
      'locked',
      'locked',
    ]);
    expect(openStep(steps, lessons, seen(...all, 'oracle:a', 'oracle:b', 'oracle:c'))?.id).toBe(
      'one-end',
    );
    // The next act waits for the finale of the one before.
    expect(stepStates(steps, lessons, seen(...all, 'oracle:a', 'oracle:b', 'oracle:c'))[4]).toBe(
      'locked',
    );
    expect(
      openStep(steps, lessons, seen(...all, 'oracle:a', 'oracle:b', 'oracle:c', 'oracle:one-end'))
        ?.id,
    ).toBe('d');
  });

  it('never loses a solved step, even if the lesson is forgotten', () => {
    // Items stay in the map when they fade: a solved step is a recorded review.
    expect(stepStates(steps, lessons, seen('oracle:a'))[0]).toBe('solved');
  });
});
