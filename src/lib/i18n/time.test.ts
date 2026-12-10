import { describe, expect, it } from 'vitest';
import { relativeTime } from './time.ts';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe('relativeTime', () => {
  it('says "now" under a minute', () => {
    expect(relativeTime(-20_000, 'en')).toBe('now');
    expect(relativeTime(20_000, 'it')).toBe('ora');
  });
  it('picks the unit by size, past and future', () => {
    expect(relativeTime(-5 * MIN, 'en')).toBe('5 minutes ago');
    expect(relativeTime(5 * HOUR, 'en')).toBe('in 5 hours');
    expect(relativeTime(-3 * DAY, 'en')).toBe('3 days ago');
    expect(relativeTime(2 * DAY, 'it')).toBe('dopodomani');
    expect(relativeTime(-60 * DAY, 'en')).toBe('2 months ago');
    expect(relativeTime(400 * DAY, 'en')).toBe('next year');
  });
  it('rounds the same way in the past and the future', () => {
    expect(relativeTime(-36 * HOUR, 'en')).toBe('2 days ago');
    expect(relativeTime(36 * HOUR, 'en')).toBe('in 2 days');
  });
  it('says yesterday and tomorrow', () => {
    expect(relativeTime(-DAY, 'en')).toBe('yesterday');
    expect(relativeTime(DAY, 'it')).toBe('domani');
  });
});
