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
import { checkOracle, localizeOracle } from '../src/lib/oracle/content.ts';
import { checkFinds, localizeFinds } from '../src/lib/finds/content.ts';
import { readFinds, readFindsTranslation } from '../src/lib/finds/load.ts';
import { readOracle, readOracleTranslation } from '../src/lib/oracle/load.ts';

const root = resolve(process.argv[2] ?? 'content');
const { content, problems } = readContent(root);
problems.push(...checkIntegrity(content));
const { oracle, problems: oracleProblems } = readOracle(root);
problems.push(...oracleProblems, ...checkOracle(oracle, content));
const { finds, problems: findProblems } = readFinds(root);
problems.push(...findProblems, ...checkFinds(finds, content));
const translated = LOCALES.filter((l) => l !== DEFAULT_LOCALE);
for (const locale of translated) {
  const { translation, problems: trProblems } = readTranslation(root, locale);
  problems.push(...trProblems, ...localize(content, translation, locale).problems);
  const { translation: oracleTr, problems: oracleTrProblems } = readOracleTranslation(
    root,
    locale,
    oracle,
  );
  problems.push(...oracleTrProblems, ...localizeOracle(oracle, oracleTr, locale).problems);
  const { translation: findsTr, problems: findsTrProblems } = readFindsTranslation(root, locale);
  problems.push(...findsTrProblems, ...localizeFinds(finds, findsTr, locale).problems);
}

if (problems.length) {
  console.error(`✗ ${problems.length} content problem(s) in ${root}:`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}

console.log(
  `✓ content OK: ${content.letters.length} letters, ${content.lemmas.length} lemmas, ` +
    `${content.lessons.length} lessons, ${content.practices.length} practices, ${content.patterns.length} patterns, ${content.theory.length} with theory, ` +
    `${content.fragments.length} fragments, ` +
    `${oracle.chapters.length} oracle chapters, ${finds.length} finds, ` +
    `${content.stages.length} stages; ` +
    `translations: ${translated.join(', ')}`,
);
