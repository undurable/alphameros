import { describe, expect, it } from 'vitest';
import { parseSound } from './sound.ts';

describe('parseSound', () => {
  it('is on unless explicitly turned off', () => {
    expect(parseSound(null)).toBe(true);
    expect(parseSound('on')).toBe(true);
    expect(parseSound('off')).toBe(false);
  });
});
