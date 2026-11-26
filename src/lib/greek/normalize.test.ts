import { describe, expect, it } from 'vitest';
import {
  equalsGreek,
  fixFinalSigma,
  isNormalizedGreek,
  normalizeGreek,
  stripDiacritics,
} from './normalize.ts';

describe('normalizeGreek', () => {
  it('composes decomposed input to NFC', () => {
    const decomposed = 'ἄνθρωπος'.normalize('NFD');
    expect(normalizeGreek(decomposed)).toBe('ἄνθρωπος'.normalize('NFC'));
  });

  it('maps oxia to tonos', () => {
    expect(normalizeGreek('ά')).toBe('ά');
  });

  it('folds variant letter forms', () => {
    expect(normalizeGreek('ϐϑϕϰϱϖ')).toBe('βθφκρπ');
    expect(normalizeGreek('λόγοϲ')).toBe('λόγος');
  });

  it('unifies elision marks', () => {
    for (const mark of ["'", 'ʼ', '᾽', '᾿', '’']) {
      expect(normalizeGreek(`ἐστ${mark}`)).toBe('ἐστ’');
    }
  });

  it('is idempotent', () => {
    const s = 'Μῆνιν ἄειδε, θεά· τί λέγεις;';
    expect(normalizeGreek(normalizeGreek(s))).toBe(normalizeGreek(s));
    expect(isNormalizedGreek(normalizeGreek(s))).toBe(true);
  });
});

describe('fixFinalSigma', () => {
  it('uses ς at word end and σ inside words', () => {
    expect(fixFinalSigma('λογοσ')).toBe('λογος');
    expect(fixFinalSigma('ςοφος')).toBe('σοφος');
    expect(fixFinalSigma('λόγος, σοφός.')).toBe('λόγος, σοφός.');
  });

  it('treats elision as word-internal', () => {
    expect(fixFinalSigma('ἐσ’')).toBe('ἐσ’');
  });

  it('skips combining marks when looking ahead', () => {
    const decomposed = 'σ́'; // sigma never takes accents, but must not crash
    expect(fixFinalSigma(decomposed)).toBe('ς́');
  });
});

describe('stripDiacritics / equalsGreek', () => {
  it('strips accents, breathings, subscripts', () => {
    expect(stripDiacritics('ᾅδης ἀνθρώπῳ')).toBe('αδης ανθρωπω');
  });

  it('compares strictly by default, ignoring case and spacing', () => {
    expect(equalsGreek('Λόγος', ' λόγος ')).toBe(true);
    expect(equalsGreek('λογος', 'λόγος')).toBe(false);
  });

  it('compares leniently when asked', () => {
    expect(equalsGreek('λογος', 'λόγος', { ignoreDiacritics: true })).toBe(true);
    expect(equalsGreek('ΛΟΓΟΣ', 'λόγος', { ignoreDiacritics: true })).toBe(true);
  });
});
