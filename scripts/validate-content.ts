/**
 * Validate everything under /content: schemas, references, transliterations.
 * Usage: npm run validate:content [-- <content-dir>]
 */
import { resolve } from 'node:path';
import { checkIntegrity } from '../src/lib/content/integrity.ts';
import { readContent } from '../src/lib/content/load.ts';

const root = resolve(process.argv[2] ?? 'content');
const { content, problems } = readContent(root);
problems.push(...checkIntegrity(content));

if (problems.length) {
  console.error(`✗ ${problems.length} content problem(s) in ${root}:`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}

console.log(
  `✓ content OK: ${content.letters.length} letters, ${content.lemmas.length} lemmas, ` +
    `${content.lessons.length} lessons, ${content.fragments.length} fragments`,
);
