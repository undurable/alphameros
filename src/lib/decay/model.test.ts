import { describe, expect, it } from 'vitest';
import { DECAY } from './config.ts';
import { applyReview, fadesAt, replay, vitalityAt, type ItemState, type Review } from './model.ts';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const T0 = Date.UTC(2026, 0, 1);

const ok = (at: number): Review => ({ result: 'correct', at });
const ko = (at: number): Review => ({ result: 'incorrect', at });

describe('no reviews', () => {
  it('an unseen item has vitality 0 and no state', () => {
    expect(vitalityAt(null, T0)).toBe(0);
    expect(vitalityAt(undefined, T0)).toBe(0);
    expect(replay([])).toBeNull();
  });
});

describe('first review', () => {
  it('success starts at full vitality with the initial tau', () => {
    const s = applyReview(null, ok(T0));
    expect(s).toEqual({
      vitality: 1,
      tau: DECAY.initialTau,
      lastSeen: T0,
      reviews: 1,
      lapses: 0,
    });
  });

  it('failure starts weaker, with a shorter tau and one lapse', () => {
    const s = applyReview(null, ko(T0));
    expect(s.vitality).toBe(DECAY.failureVitality);
    expect(s.tau).toBe(DECAY.initialTau * DECAY.failureFactor);
    expect(s.lapses).toBe(1);
  });
});

describe('vitalityAt', () => {
  const s = applyReview(null, ok(T0));

  it('follows v0 · exp(−Δt/τ)', () => {
    expect(vitalityAt(s, T0)).toBe(1);
    expect(vitalityAt(s, T0 + s.tau)).toBeCloseTo(Math.exp(-1), 12);
    expect(vitalityAt(s, T0 + 2 * s.tau)).toBeCloseTo(Math.exp(-2), 12);
  });

  it('decreases monotonically', () => {
    let prev = 1;
    for (let h = 1; h <= 72; h++) {
      const v = vitalityAt(s, T0 + h * HOUR);
      expect(v).toBeLessThan(prev);
      prev = v;
    }
  });

  it('long gaps approach 0 without going negative or NaN', () => {
    for (const gap of [365 * DAY, 100 * 365 * DAY, Number.MAX_SAFE_INTEGER - T0]) {
      const v = vitalityAt(s, T0 + gap);
      expect(Number.isNaN(v)).toBe(false);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1e-6);
    }
  });

  it('a time before lastSeen (clock skew) does not raise vitality above v0', () => {
    expect(vitalityAt(s, T0 - DAY)).toBe(1);
  });
});

describe('repeated successes', () => {
  it('spaced successes grow tau', () => {
    let s: ItemState | null = null;
    let t = T0;
    const taus: number[] = [];
    for (let i = 0; i < 6; i++) {
      s = applyReview(s, ok(t));
      taus.push(s.tau);
      t += s.tau; // review when vitality ≈ 0.37
    }
    for (let i = 1; i < taus.length; i++) expect(taus[i]).toBeGreaterThan(taus[i - 1] ?? 0);
  });

  it('cramming (immediate repeats) adds almost nothing', () => {
    const once = applyReview(null, ok(T0));
    const crammed = replay([ok(T0), ok(T0), ok(T0), ok(T0 + 1000)]);
    expect((crammed?.tau ?? 0) / once.tau).toBeLessThan(1.001);
    expect(crammed?.reviews).toBe(4);
  });

  it('tau is capped at maxTau', () => {
    let s: ItemState | null = null;
    let t = T0;
    for (let i = 0; i < 100; i++) {
      s = applyReview(s, ok(t));
      t += 10 * s.tau;
    }
    expect(s?.tau).toBe(DECAY.maxTau);
    expect(vitalityAt(s, t)).toBeGreaterThanOrEqual(0);
  });
});

describe('repeated failures', () => {
  it('tau shrinks but never below minTau; vitality stays at the failure level', () => {
    let s: ItemState | null = applyReview(null, ok(T0));
    let t = T0;
    for (let i = 0; i < 50; i++) {
      t += HOUR;
      s = applyReview(s, ko(t));
    }
    expect(s?.tau).toBe(DECAY.minTau);
    expect(s?.vitality).toBe(DECAY.failureVitality);
    expect(s?.lapses).toBe(50);
    expect(s?.reviews).toBe(51);
  });

  it('a success after failures restores full vitality', () => {
    const s = replay([ko(T0), ko(T0 + HOUR), ok(T0 + 2 * HOUR)]);
    expect(s?.vitality).toBe(1);
  });
});

describe('ordering and merging', () => {
  it('out-of-order reviews never move lastSeen backwards', () => {
    const s = replay([ok(T0 + DAY), ok(T0)]);
    expect(s?.lastSeen).toBe(T0 + DAY);
  });

  it('merging guest reviews recomputes vitality instead of summing it', () => {
    // Account history on device A; guest reviews arrive later (server time).
    const account = [ok(T0), ok(T0 + DAY)];
    const guest = [ok(T0 + 3 * DAY), ok(T0 + 3 * DAY)];
    const merged = replay([...account, ...guest]);
    expect(merged?.vitality).toBe(1); // never above 1
    expect(merged?.lastSeen).toBe(T0 + 3 * DAY); // latest review wins
    expect(merged?.reviews).toBe(4);
    expect(vitalityAt(merged, T0 + 3 * DAY)).toBeLessThanOrEqual(1);
  });

  it('replay is deterministic', () => {
    const reviews = [ok(T0), ko(T0 + HOUR), ok(T0 + DAY), ok(T0 + 5 * DAY)];
    expect(replay(reviews)).toEqual(replay([...reviews]));
  });
});

describe('fadesAt', () => {
  it('is when vitality crosses the threshold', () => {
    const s = applyReview(null, ok(T0));
    const t = fadesAt(s, 0.7);
    expect(t).toBeCloseTo(T0 + DECAY.initialTau * Math.log(1 / 0.7), 0);
    expect(vitalityAt(s, t)).toBeCloseTo(0.7, 9);
  });
  it('is lastSeen when vitality started at or below the threshold', () => {
    const s = applyReview(null, ko(T0));
    expect(fadesAt(s, 0.7)).toBe(T0);
  });
});
