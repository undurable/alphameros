import { describe, expect, it } from 'vitest';
import { toIpa } from './ipa.ts';

describe('toIpa, English Erasmian', () => {
  it.each([
    ['λόγος', 'ˈloɡos'],
    ['ἄνθρωπος', 'ˈanθrɔːpos'],
    ['θεός', 'θeˈos'],
    ['ψυχή', 'psyˈxɛː'],
    ['φῶς', 'ˈfɔːs'],
    ['ζῷον', 'ˈzdɔːon'],
    ['ξένος', 'ˈksenos'],
  ])('reads %s as %s', (greek, ipa) => {
    expect(toIpa(greek)).toBe(ipa);
  });

  it('reads diphthongs as one sound, and a diaeresis as two', () => {
    expect(toIpa('εἰρήνη')).toBe('eɪˈrɛːnɛː');
    expect(toIpa('οὐρανός')).toBe('uːraˈnos');
    expect(toIpa('δοῦλοι')).toBe('ˈduːlɔɪ');
    expect(toIpa('αὐτός')).toBe('aʊˈtos');
    expect(toIpa('πρᾳΰς')).toBe('praːˈys');
  });

  it('reads the rough breathing as h, also on a diphthong', () => {
    expect(toIpa('ἡμέρα')).toBe('hɛːˈmera');
    expect(toIpa('υἱός')).toBe('hyiˈos');
  });

  it('marks long α ι υ only when the spelling shows it', () => {
    expect(toIpa('χώρα')).toBe('ˈxɔːra');
    expect(toIpa('γῆ')).toBe('ˈɡɛː');
    expect(toIpa('ᾠδή')).toBe('ɔːˈdɛː');
    expect(toIpa('ἀγορᾷ')).toBe('aɡoˈraː');
  });

  it('nasalizes γ before γ κ ξ χ', () => {
    expect(toIpa('ἄγγελος')).toBe('ˈaŋɡelos');
    expect(toIpa('ἀνάγκη')).toBe('aˈnaŋkɛː');
  });

  it('puts the stress before the consonants that can begin a syllable', () => {
    expect(toIpa('Μυρρίνη')).toBe('myrˈrinɛː');
    expect(toIpa('ἀστήρ')).toBe('aˈstɛːr');
    expect(toIpa('Ἀθηναῖος')).toBe('aθɛːˈnaɪos');
    expect(toIpa('ἔμπορος')).toBe('ˈemporos');
    expect(toIpa('ἐμπόρου')).toBe('emˈporuː');
  });

  it('reads the grave as stress, leaves unaccented words unstressed, and drops punctuation', () => {
    expect(toIpa('τὸν λόγον βλέπει.')).toBe('ˈton ˈloɡon ˈblepeɪ');
    expect(toIpa('ὁ λόγος')).toBe('ho ˈloɡos');
    expect(toIpa('τίς λέγει;')).toBe('ˈtis ˈleɡeɪ');
  });
});

describe('toIpa on the course content', () => {
  it('turns every Greek text into IPA symbols only', async () => {
    const { resolve } = await import('node:path');
    const { readContent } = await import('../content/load.ts');
    const { content } = readContent(resolve(import.meta.dirname, '../../../content'));
    const texts = [
      ...content.letters.map((l) => l.name.greek),
      ...content.lemmas.flatMap((l) => [l.greek, ...l.forms.map((f) => f.greek)]),
      ...[...content.lessons, ...content.practices].flatMap((l) =>
        l.exercises.flatMap((e) => ('greek' in e ? [e.greek] : 'text' in e ? [e.text] : [])),
      ),
    ];
    const ipaOnly = /^[ˈ a-zɡŋθɛɔɪʊːx]*$/u;
    const bad = texts.filter((t) => !ipaOnly.test(toIpa(t)) || toIpa(t).trim() === '');
    expect(bad).toEqual([]);
  });
});
