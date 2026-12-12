/**
 * Validate everything under /content: schemas, references, transliterations,
 * and the translations in /content/i18n (complete, no unknown ids).
 * Usage: npm run validate:content [-- <content-dir>]
 */
import { resolve } from 'node:path';
import { DEFAULT_LOCALE, LOCALES } from '../src/lib/i18n/locales.ts';
import { checkIntegrity } from '../src/lib/content/integrity.ts';
import { readContent } from '../src/lib/content/load.ts';
import { localize, readTranslation } from '../src/lib/content/localize.ts';

const root = resolve(process.argv[2] ?? 'content');
const { content, problems } = readContent(root);
problems.push(...checkIntegrity(content));
const translated = LOCALES.filter((l) => l !== DEFAULT_LOCALE);
for (const locale of translated) {
  const { translation, problems: trProblems } = readTranslation(root, locale);
  problems.push(...trProblems, ...localize(content, translation, locale).problems);
}

if (problems.length) {
  console.error(`✗ ${problems.length} content problem(s) in ${root}:`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}

console.log(
  `✓ content OK: ${content.letters.length} letters, ${content.lemmas.length} lemmas, ` +
    `${content.lessons.length} lessons, ${content.patterns.length} patterns, ` +
    `${content.fragments.length} fragments, ` +
    `${content.stages.length} stages; ` +
    `translations: ${translated.join(', ')}`,
);
