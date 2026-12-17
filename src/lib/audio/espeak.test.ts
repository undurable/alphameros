import { describe, expect, it } from 'vitest';
import { toIpa } from '../greek/ipa.ts';
import { ipaToEspeak } from './espeak.ts';

describe('ipaToEspeak', () => {
  it('maps vowels, diphthongs, consonants and stress', () => {
    expect(ipaToEspeak('ˈloɡos')).toBe("'logos");
    expect(ipaToEspeak('ˈanθrɔːpos')).toBe("'anTRO:pos");
    expect(ipaToEspeak('eɪˈrɛːnɛː')).toBe("eI'RE:nE:");
    expect(ipaToEspeak('ˈaŋɡelos')).toBe("'aNgelos");
    expect(ipaToEspeak('ho ˈloɡos')).toBe("ho 'logos");
  });

  it('prefers the longest sequence', () => {
    expect(ipaToEspeak('ɛːu')).toBe('E:U');
    expect(ipaToEspeak('ˈduːlɔɪ')).toBe("'du:lOI");
  });

  it('refuses symbols it does not know', () => {
    expect(() => ipaToEspeak('ʃ')).toThrow('no eSpeak phoneme');
  });

  it('covers the IPA of a whole sentence', () => {
    expect(ipaToEspeak(toIpa('ὁ βίος βραχύς, ἡ δὲ τέχνη μακρή.'))).toBe(
      "ho 'bios bRa'xys hE: 'de 'texnE: ma'kRE:",
    );
  });
});
