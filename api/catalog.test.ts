import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadCatalog } from './catalog.ts';

describe('loadCatalog', () => {
  it('lists every item a learner can record, oracle steps included', () => {
    const catalog = loadCatalog(resolve(import.meta.dirname, '../content'));
    expect(catalog.has('letter:alpha')).toBe(true);
    expect(catalog.has('lemma:logos')).toBe(true);
    // A tablet and an act's finale: both are steps of the game.
    expect(catalog.has('oracle:vestibule-mouth')).toBe(true);
    expect(catalog.has('oracle:vestibule-springs')).toBe(true);
  });
});
