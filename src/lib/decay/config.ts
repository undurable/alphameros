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
  /**
   * A complete lesson is consolidated once every one of its items lasts at
   * least this long: it stops asking to be reviewed (it still fades, slowly).
   */
  consolidatedTau: 30 * DAY,
} as const;

export type DecayConfig = typeof DECAY;

/**
 * Fading render thresholds (design canvas, "Fading, by vitality").
 * A word is drawn whole at or above `pale`, then its letters pale, are lost,
 * and finally only a shadow is left below `shadow`.
 */
export const FADE = {
  /** Below this vitality some letters turn pale. */
  pale: 0.7,
  /** Below this, some letters are lost (shown as a dot). */
  lost: 0.4,
  /** Below this, only a few faint strokes are left. */
  strokes: 0.15,
  /** Below this, the word is a blurred shadow. */
  shadow: 0.05,
  /** Share of letters pale at the bottom of the "pale" band. */
  maxPale: 0.5,
  /** Share of letters lost at the bottom of the "lost" band. */
  maxLost: 0.6,
  /** Share of letters still visible as strokes. */
  strokesKept: 0.3,
} as const;
export type FadeConfig = typeof FADE;

/** Fading scaffolding (SPEC §1.3): help that recedes as the letters are learned. */
export const SCAFFOLD = {
  /**
   * Outside exercises, a word's transliteration is shown unasked while any of
   * its letters is below this vitality, and offered on request once all are.
   */
  translitKnown: 0.7,
} as const;
