import { describe, expect, it } from 'vitest';
import { fillGap, gapProblems, splitGap } from './gap.ts';
import { Exercise } from './schemas.ts';
import { parseLabel, parseQuestions } from './view.ts';

const issues = (raw: object) => {
  const r = Exercise.safeParse(raw);
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
};
const refs = [{ itemType: 'lemma', itemId: 'logos' }];

describe('gap markup', () => {
  it('splits text with one gap and fills it', () => {
    const gap = splitGap('τὸν λόγ[[ον]] βλέπει.');
    expect(gap).toEqual({ before: 'τὸν λόγ', ending: 'ον', after: ' βλέπει.' });
    expect(gap && fillGap(gap)).toBe('τὸν λόγον βλέπει.');
    expect(gap && fillGap(gap, 'ος')).toBe('τὸν λόγος βλέπει.');
  });

  it('wants exactly one gap', () => {
    expect(splitGap('τὸν λόγον')).toBeNull();
    expect(splitGap('τ[[ὸν]] λόγ[[ον]]')).toBeNull();
  });

  it('wants the gap at the end of a word, after a stem', () => {
    expect(gapProblems({ before: 'τὸν ', ending: 'λόγον', after: '' })).toEqual([
      'the gap must follow the stem of a word',
    ]);
    expect(gapProblems({ before: 'λ', ending: 'όγ', after: 'ον' })).toEqual([
      'the gap must end its word (an ending)',
    ]);
  });
});

describe('fill-ending', () => {
  const base = { id: 'f', type: 'fill-ending', prompt: 'Fill', itemRefs: refs };

  it('accepts one ending gap with distinct distractors', () => {
    expect(issues({ ...base, text: 'τὸν λόγ[[ον]].', distractors: ['ος', 'οι'] })).toEqual([]);
  });

  it('reports a missing gap, the answer among the distractors and unnormalized Greek', () => {
    expect(issues({ ...base, text: 'τὸν λόγον.', distractors: ['ος'] })).toEqual([
      'text: needs exactly one gap, [[ending]]',
    ]);
    expect(issues({ ...base, text: 'τὸν λόγ[[ον]].', distractors: ['ον', 'ος', 'ος'] })).toEqual([
      'distractors: must not include the answer',
      'distractors: must differ',
    ]);
    // Final sigma: λόγ + σ is not normalized.
    expect(issues({ ...base, text: 'ὁ λόγ[[οσ]].', distractors: ['ον'] })).toContain(
      'text: Greek text must be normalized (run normalizeGreek)',
    );
  });
});

describe('parse', () => {
  const base = { id: 'p', type: 'parse', prompt: 'Parse', greek: 'τὸν λόγον βλέπει.', itemRefs: refs };

  it('accepts an answer, a marked form and restricted choices', () => {
    expect(
      issues({ ...base, form: 'τὸν λόγον', answer: { case: 'acc', number: 'sg' }, choices: { case: ['nom', 'acc'] } }),
    ).toEqual([]);
  });

  it('reports empty answers, unknown values, bad choices and a form not in the Greek', () => {
    expect(issues({ ...base, answer: {} })).toEqual(['answer: ask about at least one dimension']);
    expect(issues({ ...base, answer: { case: 'abl' } })).not.toEqual([]);
    expect(
      issues({ ...base, form: 'λόγος', answer: { case: 'acc' }, choices: { case: ['nom', 'gen'], number: ['sg', 'pl'] } }),
    ).toEqual([
      'choices.case: must include the answer, acc',
      'choices.number: number is not asked about',
      'form: must appear in the Greek',
    ]);
  });

  it('asks in grammar order, with all values unless restricted', () => {
    const ex = Exercise.parse({ ...base, answer: { number: 'pl', case: 'acc' }, choices: { case: ['nom', 'acc'] } });
    if (ex.type !== 'parse') throw new Error('expected parse');
    expect(parseQuestions(ex)).toEqual([
      { dimension: 'case', values: ['nom', 'acc'], answer: 'acc' },
      { dimension: 'number', values: ['sg', 'pl'], answer: 'pl' },
    ]);
    expect(parseLabel(ex.answer, { acc: 'accusative', pl: 'plural' })).toBe('accusative plural');
  });
});
