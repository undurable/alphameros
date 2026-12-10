import { describe, expect, it } from 'vitest';
import { FADE } from './config.ts';
import { fadeOrder, fadeStage, fadeWord, vitalityState, type GlyphState } from './fade.ts';

const states = (id: string, text: string, v: number): GlyphState[] =>
  fadeWord(id, text, v).glyphs.map((g) => g.state);
const count = (xs: GlyphState[], s: GlyphState) => xs.filter((x) => x === s).length;

describe('fadeStage', () => {
  it('follows the five bands of the design', () => {
    expect(fadeStage(1)).toBe('whole');
    expect(fadeStage(FADE.pale)).toBe('whole');
    expect(fadeStage(0.6)).toBe('pale');
    expect(fadeStage(FADE.lost)).toBe('pale');
    expect(fadeStage(0.3)).toBe('lost');
    expect(fadeStage(0.1)).toBe('strokes');
    expect(fadeStage(0.04)).toBe('shadow');
    expect(fadeStage(0)).toBe('shadow');
  });
});

describe('fadeOrder', () => {
  it('is a permutation, fixed per id', () => {
    const a = fadeOrder('thalassa', 7);
    expect([...a].sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(fadeOrder('thalassa', 7)).toEqual(a);
  });
  it('differs between words', () => {
    expect(fadeOrder('thalassa', 7)).not.toEqual(fadeOrder('anthropos', 7));
  });
});

describe('fadeWord', () => {
  it('keeps letters with their accents and breathings as one glyph', () => {
    const w = fadeWord('anthropos', 'ἄνθρωπος', 1);
    expect(w.glyphs.map((g) => g.ch)).toEqual(['ἄ', 'ν', 'θ', 'ρ', 'ω', 'π', 'ο', 'ς']);
    // Decomposed input is normalized first.
    expect(fadeWord('x', 'ἄνθρωπος'.normalize('NFD'), 1).glyphs).toHaveLength(8);
  });

  it('draws a strong word whole', () => {
    const s = states('thalassa', 'θάλαττα', 0.9);
    expect(count(s, 'ink')).toBe(7);
  });

  it('pales some letters, more as vitality drops', () => {
    const top = states('thalassa', 'θάλαττα', 0.69);
    const bottom = states('thalassa', 'θάλαττα', 0.41);
    expect(count(top, 'pale')).toBeGreaterThanOrEqual(1);
    expect(count(bottom, 'pale')).toBeGreaterThan(count(top, 'pale'));
    expect(count(bottom, 'lost')).toBe(0);
  });

  it('loses letters but never all of them', () => {
    const s = states('thalassa', 'θάλαττα', 0.16);
    expect(count(s, 'lost')).toBeGreaterThanOrEqual(1);
    expect(count(s, 'ink')).toBeGreaterThanOrEqual(1);
    // A two-letter word keeps one letter.
    expect(count(states('ge', 'γῆ', 0.16), 'ink')).toBe(1);
  });

  it('leaves a few faint strokes, then a shadow', () => {
    const s = states('thalassa', 'θάλαττα', 0.1);
    expect(count(s, 'ink')).toBe(0);
    expect(count(s, 'pale')).toBe(2);
    expect(count(s, 'lost')).toBe(5);
    const shadow = fadeWord('thalassa', 'θάλαττα', 0.01);
    expect(shadow.stage).toBe('shadow');
    expect(shadow.glyphs.every((g) => g.state === 'ink')).toBe(true);
  });

  it('loses letters progressively: a letter lost at one vitality stays lost below it', () => {
    let prev = new Set<number>();
    for (let v = 0.39; v >= 0.15; v -= 0.02) {
      const lost = new Set(
        states('mneme', 'μνήμη', v).flatMap((s, i) => (s === 'lost' ? [i] : [])),
      );
      for (const i of prev) expect(lost.has(i)).toBe(true);
      prev = lost;
    }
  });

  it('never fades spaces or punctuation', () => {
    const s = states('phrase', 'ὁ λόγος;', 0.2);
    expect(s[1]).toBe('text');
    expect(s.at(-1)).toBe('text');
  });

  it('is deterministic', () => {
    expect(fadeWord('psyche', 'ψυχή', 0.3)).toEqual(fadeWord('psyche', 'ψυχή', 0.3));
  });
});

describe('vitalityState', () => {
  it('follows the fading bands', () => {
    expect(vitalityState(1)).toBe('vivid');
    expect(vitalityState(FADE.pale)).toBe('vivid');
    expect(vitalityState(0.69)).toBe('fading');
    expect(vitalityState(FADE.lost)).toBe('fading');
    expect(vitalityState(0.39)).toBe('faint');
    expect(vitalityState(FADE.strokes)).toBe('faint');
    expect(vitalityState(0.14)).toBe('almost-gone');
    expect(vitalityState(0)).toBe('almost-gone');
  });
});
