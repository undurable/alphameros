/**
 * WCAG contrast of the design tokens in global.css, light and dark.
 * Fails if a colour change drops text below 4.5:1 (or 3:1 for UI boundaries).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(import.meta.dirname, 'global.css'), 'utf8');

function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(selector);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  return Object.fromEntries(
    [...body.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1] ?? '', m[2] ?? '']),
  );
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const themes = {
  light: tokens(':root {'),
  dark: tokens(":root[data-theme='dark']"),
};

describe.each(Object.entries(themes))('%s theme', (_name, t) => {
  it('defines every token', () => {
    for (const k of [
      'bg',
      'surface',
      'sheet',
      'ink',
      'muted',
      'accent',
      'on-accent',
      'right',
      'mid',
      'wrong',
    ]) {
      expect(t[k], k).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it.each(['ink', 'muted', 'accent', 'right', 'mid', 'wrong'])(
    '%s text is ≥ 4.5:1 on every ground',
    (fg) => {
      for (const ground of ['bg', 'surface', 'sheet']) {
        expect(contrast(t[fg] ?? '', t[ground] ?? ''), `${fg} on ${ground}`).toBeGreaterThanOrEqual(
          4.5,
        );
      }
    },
  );

  it('button text on accent and danger is ≥ 4.5:1', () => {
    expect(contrast(t['on-accent'] ?? '', t['accent'] ?? '')).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t['bg'] ?? '', t['wrong'] ?? '')).toBeGreaterThanOrEqual(4.5);
  });
});

it('the dark tokens are the same in the media query and the forced theme', () => {
  const media = tokens(":root:not([data-theme='light'])");
  expect(media).toEqual(themes.dark);
});
