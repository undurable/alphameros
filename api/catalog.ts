import { checkIntegrity } from '../src/lib/content/integrity.ts';
import { readContent } from '../src/lib/content/load.ts';
import { checkOracle } from '../src/lib/oracle/content.ts';
import { readOracle } from '../src/lib/oracle/load.ts';
import { endingsOf } from '../src/lib/oracle/chapters.ts';
import { itemKey, type Catalog } from './sync-service.ts';

/** Load /content and return the set of items a learner can record. Throws on invalid content. */
export function loadCatalog(contentDir: string): Catalog {
  const { content, problems } = readContent(contentDir);
  problems.push(...checkIntegrity(content));
  const { oracle, problems: oracleProblems } = readOracle(contentDir);
  problems.push(...oracleProblems, ...checkOracle(oracle, content));
  if (problems.length)
    throw new Error(`Invalid content in ${contentDir}:\n- ${problems.join('\n- ')}`);
  return new Set([
    ...content.letters.map((l) => itemKey('letter', l.id)),
    ...content.lemmas.map((l) => itemKey('lemma', l.id)),
    ...content.patterns.map((p) => itemKey('pattern', p.id)),
    ...oracle.chapters.flatMap(endingsOf).map((e) => itemKey('oracle', e.id)),
  ]);
}
