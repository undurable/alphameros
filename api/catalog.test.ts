import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadCatalog } from './catalog.ts';

describe('loadCatalog', () => {
  it('lists every item a learner can record, oracle endings included', () => {
    const catalog = loadCatalog(resolve(import.meta.dirname, '../content'));
    expect(catalog.has('letter:alpha')).toBe(true);
    expect(catalog.has('lemma:logos')).toBe(true);
    // Endings of the oracle's chapters.
    expect(catalog.has('oracle:inn-human')).toBe(true);
    expect(catalog.has('oracle:goddess-write')).toBe(true);
  });
});
