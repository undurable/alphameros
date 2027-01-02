/**
 * Astro integration: after the build, write dist/sw.js from src/pwa/sw.js
 * with a version (hash of the whole build) and the list of files to precache.
 * No dependency: a hand-written service worker, see docs/decisions.md.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Pages cached at install, in both languages; lesson pages are cached when visited. */
const PAGES = ['/', '/learn/', '/words/', '/finds/', '/review/', '/oracle/', '/account/'];
const LOCALE_PREFIXES = ['', '/it'];
/** Shell files: everything under these folders, plus these files. */
const SHELL_DIRS = ['_astro', 'fonts', 'icons'];
const SHELL_FILES = [
  'favicon.svg',
  'apple-touch-icon.png',
  'manifest.json',
  'it/manifest.json',
  'theme-init.js',
  'locale-init.js',
];

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

export function swIntegration() {
  return {
    name: 'alphameros-sw',
    hooks: {
      'astro:build:done': ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const files = walk(root)
          .map((p) => relative(root, p).split(sep).join('/'))
          .filter((p) => p !== 'sw.js')
          .sort();
        const hash = createHash('sha256');
        for (const f of files) hash.update(f).update(readFileSync(join(root, f)));
        const version = hash.digest('hex').slice(0, 12);

        const shell = files.filter(
          (f) => SHELL_DIRS.some((d) => f.startsWith(`${d}/`)) && !f.endsWith('LICENSE.md'),
        );
        const extra = SHELL_FILES.filter((f) => files.includes(f));
        const pages = LOCALE_PREFIXES.flatMap((pre) =>
          PAGES.map((p) => (pre + p).replace('//', '/')),
        );
        const precache = [...pages, ...[...shell, ...extra].map((f) => `/${f}`)];

        const template = readFileSync(fileURLToPath(new URL('./sw.js', import.meta.url)), 'utf8');
        const sw = template
          .replace("'__VERSION__'", JSON.stringify(version))
          .replace('/* __PRECACHE__ */ []', JSON.stringify(precache, null, 2));
        if (sw.includes('__VERSION__') || sw.includes('__PRECACHE__')) {
          throw new Error('sw.js template placeholders not replaced');
        }
        writeFileSync(join(root, 'sw.js'), sw);
        logger.info(`sw.js: version ${version}, ${precache.length} files precached`);
      },
    },
  };
}
