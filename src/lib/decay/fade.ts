/**
 * Fading render: how a word looks at a given vitality. Pure and deterministic:
 * the same word id always loses its letters in the same order.
 * Stages and thresholds: FADE in config.ts (design canvas, "Fading, by vitality").
 */
import { FADE, type FadeConfig } from './config.ts';

export type FadeStage = 'whole' | 'pale' | 'lost' | 'strokes' | 'shadow';

/** ink: drawn normally; pale: faint; lost: replaced by a dot; text: never fades (space, punctuation). */
export type GlyphState = 'ink' | 'pale' | 'lost' | 'text';

export interface Glyph {
  /** The letter with its accents and breathings (one grapheme). */
  ch: string;
  state: GlyphState;
}

export interface FadedWord {
  stage: FadeStage;
  glyphs: Glyph[];
}

export function fadeStage(vitality: number, config: FadeConfig = FADE): FadeStage {
  if (vitality >= config.pale) return 'whole';
  if (vitality >= config.lost) return 'pale';
  if (vitality >= config.strokes) return 'lost';
  if (vitality >= config.shadow) return 'strokes';
  return 'shadow';
}

/** How a learner reads vitality, in words: the same bands as the fading render. */
export type VitalityState = 'vivid' | 'fading' | 'faint' | 'almost-gone';

export function vitalityState(vitality: number, config: FadeConfig = FADE): VitalityState {
  if (vitality >= config.pale) return 'vivid';
  if (vitality >= config.lost) return 'fading';
  if (vitality >= config.strokes) return 'faint';
  return 'almost-gone';
}

/** 32-bit FNV-1a hash of a string. */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: a small seeded random source in [0, 1). */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The order in which a word's letters fade: a permutation of `count` indices, fixed per id. */
export function fadeOrder(id: string, count: number): number[] {
  const order = Array.from({ length: count }, (_, i) => i);
  const random = seeded(hash(id));
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j] as number, order[i] as number];
  }
  return order;
}

const LETTER = /\p{L}/u;

/** Split text into graphemes: a base character with the marks that follow it. */
function graphemes(text: string): string[] {
  return text.normalize('NFC').match(/\P{M}\p{M}*/gu) ?? [];
}

/** Position of `v` inside the band [lo, hi), from 0 at the top to 1 at the bottom. */
const depth = (v: number, lo: number, hi: number) => Math.min(1, Math.max(0, (hi - v) / (hi - lo)));

/**
 * How `text` looks at `vitality`. `id` (the item id) fixes the order in which
 * letters fade. Spaces and punctuation never fade. At least one letter is
 * always left until the shadow stage.
 */
export function fadeWord(
  id: string,
  text: string,
  vitality: number,
  config: FadeConfig = FADE,
): FadedWord {
  const chars = graphemes(text);
  const letterIdx = chars.flatMap((ch, i) => (LETTER.test(ch) ? [i] : []));
  const n = letterIdx.length;
  const stage = fadeStage(vitality, config);
  const states: GlyphState[] = chars.map((ch) => (LETTER.test(ch) ? 'ink' : 'text'));

  // Letters in the order they fade; the last ones survive longest.
  const order = fadeOrder(id, n).map((k) => letterIdx[k] as number);
  const mark = (count: number, state: GlyphState, from = 0) => {
    for (const i of order.slice(from, from + count)) states[i] = state;
  };

  if (stage === 'pale') {
    const d = depth(vitality, config.lost, config.pale);
    mark(Math.max(1, Math.round(n * config.maxPale * d)), 'pale');
  } else if (stage === 'lost') {
    const d = depth(vitality, config.strokes, config.lost);
    const lost = Math.min(n - 1, Math.max(1, Math.round(n * config.maxLost * d)));
    mark(lost, 'lost');
  } else if (stage === 'strokes') {
    const kept = Math.min(n, Math.max(1, Math.round(n * config.strokesKept)));
    mark(n - kept, 'lost');
    mark(kept, 'pale', n - kept);
  }
  // 'whole' and 'shadow' keep every letter in ink: the shadow is drawn on the whole word.

  return { stage, glyphs: chars.map((ch, i) => ({ ch, state: states[i] as GlyphState })) };
}
