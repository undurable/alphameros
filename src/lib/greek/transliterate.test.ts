import { describe, expect, it } from 'vitest';
import { transliterate } from './transliterate.ts';

const t = (s: string): string => transliterate(s);
const ta = (s: string): string => transliterate(s, { accents: true });

describe('transliterate: real passages', () => {
  it('Iliad 1.1', () => {
    expect(t('μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος')).toBe('mēnin aeide thea Pēlēïadeō Achilēos');
  });

  it('Odyssey 1.1', () => {
    expect(t('ἄνδρα μοι ἔννεπε, Μοῦσα, πολύτροπον')).toBe('andra moi ennepe, Mousa, polytropon');
  });

  it('John 1.1', () => {
    expect(t('Ἐν ἀρχῇ ἦν ὁ λόγος')).toBe('En archēi ēn ho logos');
  });

  it('Greek punctuation: question mark and ano teleia', () => {
    expect(t('τί λέγεις;')).toBe('ti legeis?');
    expect(t('τί λέγεις;')).toBe('ti legeis?');
    expect(t('οὕτως· καλῶς')).toBe('houtōs; kalōs');
    expect(t('οὕτως· καλῶς')).toBe('houtōs; kalōs');
  });
});

describe('transliterate: breathings', () => {
  it.each([
    ['ὁ', 'ho'],
    ['ἡ', 'hē'],
    ['ἀνήρ', 'anēr'],
    ['Ὅμηρος', 'Homēros'],
    ['Ἡρόδοτος', 'Hērodotos'],
    ['ὕδωρ', 'hydōr'],
    ['υἱός', 'hyios'],
  ])('%s → %s', (greek, latin) => expect(t(greek)).toBe(latin));

  it('rough breathing on a diphthong goes before the whole diphthong', () => {
    expect(t('οἱ')).toBe('hoi');
    expect(t('αἱ')).toBe('hai');
    expect(t('Αἱ')).toBe('Hai');
    expect(t('Εὑρώπη')).toBe('Heurōpē');
    expect(t('οὗτος')).toBe('houtos');
  });

  it('smooth breathing is silent', () => {
    expect(t('οὐρανός')).toBe('ouranos');
    expect(t('Ἀθῆναι')).toBe('Athēnai');
  });

  it('rho: initial and double rho take h', () => {
    expect(t('ῥήτωρ')).toBe('rhētōr');
    expect(t('Ῥόδος')).toBe('Rhodos');
    expect(t('Πύρρος')).toBe('Pyrrhos');
    expect(t('Πύῤῥος')).toBe('Pyrrhos');
    expect(t('ἄρα')).toBe('ara');
  });
});

describe('transliterate: accents', () => {
  it('drops accents by default', () => {
    expect(t('λόγος ἀνθρώπου φῶς τὸν')).toBe('logos anthrōpou phōs ton');
  });

  it('carries accents when asked', () => {
    expect(ta('λόγος')).toBe('lógos');
    expect(ta('τὸν')).toBe('tòn');
    expect(ta('ἀνθρώπου')).toBe('anthrṓpou');
    expect(ta('φῶς')).toBe('phō̂s');
    expect(ta('Μοῦσα')).toBe('Moûsa');
    expect(ta('οἶκος')).toBe('oîkos');
  });

  it('accepts oxia (U+1F71) and tonos (U+03AC) alike', () => {
    expect(ta('ά')).toBe(ta('ά'));
  });

  it('output is NFC', () => {
    const out = ta('ἀνθρώπου ψυχῆς');
    expect(out).toBe(out.normalize('NFC'));
  });
});

describe('transliterate: iota subscript and adscript', () => {
  it.each([
    ['τῇ', 'tēi'],
    ['ᾠδή', 'ōidē'],
    ['ᾅδης', 'hāidēs'],
    ['χώρᾳ', 'chōrāi'],
    ['ᾼ', 'Āi'],
    ['τῆι', 'tēi'], // adscript is already a plain iota
  ])('%s → %s', (greek, latin) => expect(t(greek)).toBe(latin));

  it('accent stays on the vowel, before the subscript i', () => {
    expect(ta('τῷ')).toBe('tō̂i');
  });
});

describe('transliterate: diphthongs and diaeresis', () => {
  it.each([
    ['αἰεί', 'aiei'],
    ['εὐχή', 'euchē'],
    ['Ζεύς', 'Zeus'],
    ['ηὔξανε', 'ēuxane'],
    ['οὐ', 'ou'],
    ['μυῖα', 'myia'],
    ['καί', 'kai'],
  ])('%s → %s', (greek, latin) => expect(t(greek)).toBe(latin));

  it('diaeresis breaks the diphthong', () => {
    expect(t('ἀϋτή')).toBe('aytē'); // not "autē"
    expect(t('Πηληϊάδεω')).toBe('Pēlēïadeō');
    expect(t('πραΰς')).toBe('prays');
    expect(t('ὀϊστός')).toBe('oïstos'); // not "oistos"
  });

  it('breathing or accent on the first vowel means no diphthong', () => {
    expect(t('ἄυπνος')).toBe('aypnos');
  });
});

describe('transliterate: consonants', () => {
  it('γ before γ κ ξ χ is a nasal', () => {
    expect(t('ἄγγελος')).toBe('angelos');
    expect(t('ἀνάγκη')).toBe('anankē');
    expect(t('σφίγξ')).toBe('sphinx');
    expect(t('ἔλεγχος')).toBe('elenchos');
    expect(t('γῆ')).toBe('gē');
  });

  it('digraphs', () => {
    expect(t('θεός φίλος χάρις ψυχή')).toBe('theos philos charis psychē');
    expect(t('ξένος ζῷον')).toBe('xenos zōion');
  });

  it('final and medial sigma both give s, lunate sigma too', () => {
    expect(t('σοφός')).toBe('sophos');
    expect(t('λόγοσ')).toBe('logos');
    expect(t('λόγοϲ')).toBe('logos');
  });
});

describe('transliterate: case', () => {
  it('capitalized words keep the capital on the first Latin letter', () => {
    expect(t('Θῆβαι')).toBe('Thēbai');
    expect(t('Χάος')).toBe('Chaos');
    expect(t('Ψαπφώ')).toBe('Psapphō');
  });

  it('all-caps words stay all-caps', () => {
    expect(t('ΑΘΗΝΑΙ')).toBe('ATHĒNAI');
    expect(t('ΘΕΟΣ')).toBe('THEOS');
  });
});

describe('transliterate: other input', () => {
  it('elision mark is kept as ’', () => {
    expect(t('ἐστ’ ἀνήρ')).toBe('est’ anēr');
    expect(t("δ' ἄρα")).toBe('d’ ara');
  });

  it('macrons on α ι υ are kept', () => {
    expect(t('ᾱ̓́ν')).toBe('ān');
  });

  it('non-Greek text passes through unchanged', () => {
    expect(t('abc 123 — ok')).toBe('abc 123 — ok');
    expect(t('')).toBe('');
  });
});
