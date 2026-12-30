import { describe, expect, it } from 'vitest';
import { GREEK_KEYS, bareForm, isGreekWord, isRightForm, pressKey } from './inflect.ts';
import { Exercise } from './schemas.ts';

describe('isRightForm', () => {
  it('does not ask for accents, breathings, capitals or the final sigma', () => {
    expect(isRightForm('καλας', ['καλάς'])).toBe(true);
    expect(isRightForm(' ΚΑΛΆΣ ', ['καλάς'])).toBe(true);
    expect(isRightForm('καλασ', ['καλάς'])).toBe(true);
    expect(isRightForm('αδικον', ['ἄδικον'])).toBe(true);
  });

  it('asks for the iota subscript', () => {
    expect(isRightForm('δικαια', ['δικαίᾳ'])).toBe(false);
    expect(isRightForm('δικαιᾳ', ['δικαίᾳ'])).toBe(true);
    expect(bareForm('τιμῇ')).toBe('τιμῃ');
  });

  it('accepts any of the forms given, and nothing else', () => {
    expect(isRightForm('λυουσι', ['λύουσιν', 'λύουσι'])).toBe(true);
    expect(isRightForm('λυει', ['λύουσιν', 'λύουσι'])).toBe(false);
    expect(isRightForm('', ['λύει'])).toBe(false);
  });
});

describe('typing', () => {
  it('knows a Greek word from anything else', () => {
    expect(isGreekWord('καλάς')).toBe(true);
    expect(isGreekWord('kalas')).toBe(false);
    expect(isGreekWord('τὰς καλάς')).toBe(false);
    expect(isGreekWord('')).toBe(false);
  });

  it('inserts keys at the caret, replaces a selection, deletes, and keeps sigma right', () => {
    expect(pressKey('καλο', 4, 4, 'σ')).toEqual({ text: 'καλος', caret: 5 });
    expect(pressKey('καλος', 5, 5, 'ν')).toEqual({ text: 'καλοσν', caret: 6 });
    expect(pressKey('κλος', 1, 1, 'α')).toEqual({ text: 'καλος', caret: 2 });
    expect(pressKey('καλος', 3, 5, 'η')).toEqual({ text: 'καλη', caret: 4 });
    expect(pressKey('καλος', 5, 5, '')).toEqual({ text: 'καλο', caret: 4 });
    expect(pressKey('καλος', 0, 0, '')).toEqual({ text: 'καλος', caret: 0 });
  });

  it('has a key for every letter an answer can need', () => {
    expect(GREEK_KEYS).toHaveLength(27);
    expect(new Set(GREEK_KEYS).size).toBe(27);
    expect(GREEK_KEYS.every((k) => k.length === 1 && isGreekWord(k))).toBe(true);
  });
});

describe('inflect schema', () => {
  const base = {
    id: 'i',
    type: 'inflect',
    prompt: 'Write the form.',
    greek: 'καλός',
    parse: { case: 'acc', number: 'pl', gender: 'f' },
    forms: ['καλάς'],
    itemRefs: [{ itemType: 'lemma', itemId: 'kalos' }],
  };
  const issues = (raw: object) => {
    const r = Exercise.safeParse(raw);
    return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
  };

  it('accepts a word, the form asked for and its spellings', () => {
    expect(issues(base)).toEqual([]);
    expect(issues({ ...base, greek: 'λύω', parse: { person: '3', number: 'pl' }, forms: ['λύουσιν', 'λύουσι'] })).toEqual([]);
  });

  it('reports an empty parse, more than one word, and forms that differ only in accents', () => {
    expect(issues({ ...base, parse: {} })).toEqual(['parse: ask for at least one dimension']);
    expect(issues({ ...base, forms: ['τὰς καλάς'] })).toEqual(['forms.0: must be one Greek word']);
    expect(issues({ ...base, forms: ['καλάς', 'καλὰς'] })).toEqual(['forms: must differ in more than accents']);
  });
});
