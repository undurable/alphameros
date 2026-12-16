import { describe, expect, it } from 'vitest';
import {
  ALPHABET,
  latinToGreek,
  sameMessage,
  shift,
  substitute,
  substitutionKey,
  toEpigraphic,
} from './ciphers.ts';
import { transliterate } from '../greek/transliterate.ts';

describe('toEpigraphic', () => {
  it('writes Greek as an inscription: capitals, no diacritics, no punctuation', () => {
    expect(toEpigraphic('ἡ μνήμη')).toBe('Η ΜΝΗΜΗ');
    expect(toEpigraphic('ᾠδή')).toBe('ΩΔΗ');
    expect(toEpigraphic('τίς ἐστιν;')).toBe('ΤΙΣ ΕΣΤΙΝ');
    expect(toEpigraphic('  λόγος,  καὶ  θεός. ')).toBe('ΛΟΓΟΣ ΚΑΙ ΘΕΟΣ');
    expect(toEpigraphic('ἔστ’ ἀεί')).toBe('ΕΣΤ ΑΕΙ');
  });
});

describe('shift', () => {
  it('moves letters along the 24-letter alphabet and wraps around', () => {
    expect(ALPHABET).toHaveLength(24);
    expect(shift('ΑΒΓ', 1)).toBe('ΒΓΔ');
    expect(shift('Ω', 1)).toBe('Α');
    expect(shift('Α', -1)).toBe('Ω');
    expect(shift('ΜΝΗΜΗ', 24)).toBe('ΜΝΗΜΗ');
  });

  it('leaves spaces alone and undoes itself', () => {
    const text = 'Ο ΛΟΓΟΣ ΚΑΙ Η ΜΝΗΜΗ';
    for (let n = 1; n < 24; n++) {
      expect(shift(text, n)).not.toBe(text);
      expect(shift(shift(text, n), -n)).toBe(text);
    }
    expect(shift('Α Β', 2)).toBe('Γ Δ');
  });
});

describe('substitution', () => {
  it('is a fixed derangement of the alphabet for each seed', () => {
    const key = substitutionKey('tablet-1');
    expect(new Set(key.values()).size).toBe(24);
    for (const [plain, cipher] of key) expect(cipher).not.toBe(plain);
    expect([...substitutionKey('tablet-1')]).toEqual([...key]);
    expect([...substitutionKey('tablet-2')]).not.toEqual([...key]);
  });

  it('enciphers letters only', () => {
    const key = substitutionKey('x');
    const cipher = substitute('ΚΑΙ ΘΕΟΣ', key);
    expect(cipher[3]).toBe(' ');
    expect(cipher).not.toContain('ΚΑΙ');
  });
});

describe('latinToGreek', () => {
  it('writes a Latin-letter message in Greek capitals, sound by sound', () => {
    expect(latinToGreek('la chiave')).toBe('ΛΑ ΧΙΑΒΕ');
    expect(latinToGreek('the path')).toBe('ΘΕ ΠΑΘ');
    expect(latinToGreek('acqua')).toBe('ΑΚΚΟΥΑ');
    expect(latinToGreek('psyche')).toBe('ΨΥΧΕ');
    expect(latinToGreek('Ho fatto!')).toBe('Ο ΦΑΤΤΟ');
    expect(latinToGreek('è così')).toBe('Ε ΚΟΣΙ');
  });

  it('refuses characters it cannot write', () => {
    expect(latinToGreek('room 101')).toBeNull();
  });
});

describe('sameMessage', () => {
  it('accepts the message as typed, ignoring case, spaces and punctuation', () => {
    expect(sameMessage('La chiave!', 'la chiave')).toBe(true);
    expect(sameMessage('lachiave', 'la chiave')).toBe(true);
    expect(sameMessage('la porta', 'la chiave')).toBe(false);
    expect(sameMessage('   ', 'la chiave')).toBe(false);
  });

  it('accepts a letter-by-letter reading of the tablet', () => {
    for (const message of ['la chiave è sotto la pietra', 'the cave is open', 'seek the spring']) {
      const tablet = latinToGreek(message) as string;
      // What a learner reads off the tablet with the course's transliteration.
      expect(sameMessage(transliterate(tablet.toLowerCase()), message)).toBe(true);
    }
    expect(sameMessage('la khiabe', 'la chiave')).toBe(true);
  });
});
