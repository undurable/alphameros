/** Relative time in words ("3 days ago", "tra 5 ore"). Pure: the delta is passed in. */
import type { Locale } from './locales.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * `deltaMs` is the moment minus now: negative in the past, positive in the
 * future. Under a minute it is "now" in either direction.
 */
export function relativeTime(deltaMs: number, locale: Locale): string {
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const abs = Math.abs(deltaMs);
  const sign = Math.sign(deltaMs);
  // Round the size, then apply the sign: Math.round(-1.5) would give -1, not -2.
  const n = (unit: number) => sign * Math.round(abs / unit);
  if (abs < MINUTE) return rtf.format(0, 'second');
  if (abs < HOUR) return rtf.format(n(MINUTE), 'minute');
  if (abs < DAY) return rtf.format(n(HOUR), 'hour');
  if (abs < 30 * DAY) return rtf.format(n(DAY), 'day');
  if (abs < 365 * DAY) return rtf.format(n(30 * DAY), 'month');
  return rtf.format(n(365 * DAY), 'year');
}
