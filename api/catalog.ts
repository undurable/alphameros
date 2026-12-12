import { checkIntegrity } from '../src/lib/content/integrity.ts';
import { readContent } from '../src/lib/content/load.ts';
import { itemKey, type Catalog } from './sync-service.ts';

/** Load /content and return the set of reviewable items. Throws on invalid content. */
export function loadCatalog(contentDir: string): Catalog {
  const { content, problems } = readContent(contentDir);
  problems.push(...checkIntegrity(content));
  if (problems.length)
    throw new Error(`Invalid content in ${contentDir}:\n- ${problems.join('\n- ')}`);
  return new Set([
    ...content.letters.map((l) => itemKey('letter', l.id)),
    ...content.lemmas.map((l) => itemKey('lemma', l.id)),
    ...content.patterns.map((p) => itemKey('pattern', p.id)),
  ]);
}
