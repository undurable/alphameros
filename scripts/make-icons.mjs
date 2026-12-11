/**
 * Render the app icons (public/icons/*.png) from the favicon design: a sepia
 * tile with α in Noto Serif. Run after changing the design: node scripts/make-icons.mjs
 * Uses Playwright's Chromium (already a dev dependency); output is committed.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

const font = readFileSync(resolve('public/fonts/noto-serif-normal-greek-eafe01.woff2')).toString(
  'base64',
);
const SEPIA = '#7a3b1e';
const PAPER = '#fbf6ec';

/** maskable: full-bleed background, glyph inside the 80% safe zone. */
const page = (size, maskable) => `<!doctype html><html><head><style>
@font-face { font-family: Glyph; src: url(data:font/woff2;base64,${font}) format('woff2'); }
html, body { margin: 0; background: transparent; }
.tile { width: ${size}px; height: ${size}px; display: flex; align-items: center; justify-content: center;
  background: ${SEPIA}; border-radius: ${maskable ? 0 : size * 0.22}px; }
.a { font-family: Glyph; color: ${PAPER}; font-size: ${size * (maskable ? 0.5 : 0.68)}px; line-height: 1;
  transform: translateY(-${size * 0.04}px); }
</style></head><body><div class="tile"><span class="a">α</span></div></body></html>`;

const out = resolve('public/icons');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
for (const [name, size, maskable] of [
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['icon-maskable-512.png', 512, true],
]) {
  const p = await browser.newPage({ viewport: { width: size, height: size } });
  await p.setContent(page(size, maskable));
  await p.evaluate(() => document.fonts.ready);
  await p.locator('.tile').screenshot({ path: `${out}/${name}`, omitBackground: true });
  await p.close();
}
await browser.close();
console.info(`icons written to ${out}`);
