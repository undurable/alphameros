/**
 * Vitality model: vitality(t) = v0 · exp(−(t − lastSeen) / tau).
 * Pure functions. Time is always passed in (ms since epoch), never read.
 */
import { DECAY, type DecayConfig } from './config.ts';

export type ReviewResult = 'correct' | 'incorrect';

export interface ItemState {
  /** Vitality right after the last review (v0). */
  vitality: number;
  /** Decay time constant, ms. */
  tau: number;
  /** Time of the last review, ms. */
  lastSeen: number;
  reviews: number;
  lapses: number;
}

export interface Review {
  result: ReviewResult;
  at: number;
}

const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/**
 * Current vitality in [0, 1]. An item never reviewed has vitality 0.
 * A time before lastSeen (clock skew) is treated as lastSeen.
 */
export function vitalityAt(state: ItemState | null | undefined, now: number): number {
  if (!state) return 0;
  const elapsed = Math.max(0, now - state.lastSeen);
  const v = state.vitality * Math.exp(-elapsed / state.tau);
  return clamp(v, 0, 1);
}

/**
 * When vitality drops below `threshold`: lastSeen + tau · ln(v0 / threshold).
 * If it started at or below the threshold, that is lastSeen itself.
 */
export function fadesAt(state: ItemState, threshold: number): number {
  if (state.vitality <= threshold) return state.lastSeen;
  return state.lastSeen + state.tau * Math.log(state.vitality / threshold);
}

/** State after one review. `state` is null for the first review of an item. */
export function applyReview(
  state: ItemState | null,
  review: Review,
  config: DecayConfig = DECAY,
): ItemState {
  const ok = review.result === 'correct';
  if (!state) {
    return {
      vitality: ok ? config.successVitality : config.failureVitality,
      tau: ok
        ? config.initialTau
        : clamp(config.initialTau * config.failureFactor, config.minTau, config.maxTau),
      lastSeen: review.at,
      reviews: 1,
      lapses: ok ? 0 : 1,
    };
  }
  // Out-of-order reviews are applied at lastSeen: time never runs backwards.
  const at = Math.max(review.at, state.lastSeen);
  const before = vitalityAt(state, at);
  const factor = ok ? 1 + config.successGain * (1 - before) : config.failureFactor;
  return {
    vitality: ok ? config.successVitality : config.failureVitality,
    tau: clamp(state.tau * factor, config.minTau, config.maxTau),
    lastSeen: at,
    reviews: state.reviews + 1,
    lapses: state.lapses + (ok ? 0 : 1),
  };
}

/**
 * Rebuild an item's state from its full review history.
 * Reviews must already be in order (by server time, then by arrival).
 */
export function replay(reviews: readonly Review[], config: DecayConfig = DECAY): ItemState | null {
  let state: ItemState | null = null;
  for (const r of reviews) state = applyReview(state, r, config);
  return state;
}
