/**
 * Decay model parameters. The only place to tune forgetting.
 * See docs/decisions.md ("Decay model") for the reasoning.
 */
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export const DECAY = {
  /** Time constant after the first successful review. */
  initialTau: 1 * DAY,
  /** Bounds for tau. */
  minTau: 4 * HOUR,
  maxTau: 365 * DAY,
  /**
   * On success, tau is multiplied by 1 + gain × (1 − v), where v is the
   * vitality just before the review. Reviewing when the word has faded
   * strengthens it more; reviewing it again immediately adds almost nothing.
   */
  successGain: 2.5,
  /** On failure, tau is multiplied by this factor (shrinks slightly). */
  failureFactor: 0.8,
  /** Vitality right after a successful review. */
  successVitality: 1,
  /** Vitality right after a failed review (the answer was just shown). */
  failureVitality: 0.5,
} as const;

export type DecayConfig = typeof DECAY;
