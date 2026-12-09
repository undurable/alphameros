import { describe, expect, it } from 'vitest';
import { readContent } from './load.ts';
import { letterIdsIn, translitNeeded } from './scaffold.ts';
import { resolve } from 'node:path';

const { letters } = readContent(resolve('content')).content;

describe('letterIdsIn', () => {
  it('finds each letter once, ignoring accents, breathings, case and final sigma', () => {
    expect(letterIdsIn('Ὅμηρος', letters)).toEqual(['omicron', 'mu', 'eta', 'rho', 'sigma']);
    expect(letterIdsIn('ᾠδή', letters)).toEqual(['omega', 'delta', 'eta']);
    expect(letterIdsIn('ὁ λόγος;', letters)).toEqual(['omicron', 'lambda', 'gamma', 'sigma']);
  });
});

describe('translitNeeded', () => {
  const known = new Set(['lambda', 'omicron', 'gamma', 'sigma']);
  const vitality = (id: string) => (known.has(id) ? 0.9 : 0.2);

  it('is false once every letter of the word is known', () => {
    expect(translitNeeded('λόγος', letters, vitality)).toBe(false);
  });
  it('is true while any letter is weak or never seen', () => {
    expect(translitNeeded('θεός', letters, vitality)).toBe(true);
    expect(translitNeeded('λόγος', letters, () => 0)).toBe(true);
  });
  it('respects the threshold', () => {
    expect(translitNeeded('λόγος', letters, () => 0.75, 0.8)).toBe(true);
  });
});
