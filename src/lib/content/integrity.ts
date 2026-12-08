/**
 * Cross-file checks on parsed content. Pure: takes data, returns problems.
 */
import { transliterate } from '../greek/transliterate.ts';
import type { Content } from './load.ts';
import type { ItemRef } from './schemas.ts';

function duplicates(ids: string[]): string[] {
  const seen = new Set<string>();
  const dup = new Set<string>();
  for (const id of ids) (seen.has(id) ? dup : seen).add(id);
  return [...dup];
}

export function checkIntegrity(content: Content): string[] {
  const problems: string[] = [];
  const letterIds = new Set(content.letters.map((l) => l.id));
  const lemmaIds = new Set(content.lemmas.map((l) => l.id));

  const dupChecks: [string, string[]][] = [
    ['letter', content.letters.map((l) => l.id)],
    ['letter order', content.letters.map((l) => String(l.order))],
    ['lemma', content.lemmas.map((l) => l.id)],
    ['lesson', content.lessons.map((l) => l.id)],
    ['lesson order', content.lessons.map((l) => String(l.order))],
    ['fragment', content.fragments.map((f) => f.id)],
    ['stage', content.stages.map((s) => s.id)],
    ['stage number', content.stages.map((s) => String(s.number))],
    ['exercise', content.lessons.flatMap((l) => l.exercises.map((e) => e.id))],
  ];
  for (const [kind, ids] of dupChecks) {
    for (const id of duplicates(ids)) problems.push(`duplicate ${kind} id: ${id}`);
  }

  // Transliterations written by hand must match the documented scheme.
  for (const l of content.letters) {
    const expected = transliterate(l.name.greek);
    if (expected !== l.name.translit) {
      problems.push(`letter ${l.id}: name translit "${l.name.translit}", expected "${expected}"`);
    }
  }
  for (const l of content.lemmas) {
    const expected = transliterate(l.greek);
    if (expected !== l.translit) {
      problems.push(`lemma ${l.id}: translit "${l.translit}", expected "${expected}"`);
    }
    for (const f of l.forms) {
      const exp = transliterate(f.greek);
      if (exp !== f.translit) {
        problems.push(`lemma ${l.id}: form ${f.greek} translit "${f.translit}", expected "${exp}"`);
      }
    }
  }

  const checkRef = (where: string, ref: ItemRef): void => {
    const known = ref.itemType === 'letter' ? letterIds : lemmaIds;
    if (!known.has(ref.itemId)) problems.push(`${where}: unknown ${ref.itemType} "${ref.itemId}"`);
  };

  for (const lesson of content.lessons) {
    const where = `lesson ${lesson.id}`;
    for (const id of lesson.letterIds) checkRef(where, { itemType: 'letter', itemId: id });
    for (const id of lesson.lemmaIds) checkRef(where, { itemType: 'lemma', itemId: id });
    for (const ex of lesson.exercises) {
      const refs = ex.type === 'match' ? ex.pairs : ex.itemRefs;
      for (const ref of refs) checkRef(`${where} / exercise ${ex.id}`, ref);
    }
  }

  // Stages cover the lesson numbers from 1 on, with no gaps or overlaps.
  let next = 1;
  for (const stage of [...content.stages].sort((a, b) => a.number - b.number)) {
    const { from, to } = stage.lessons;
    if (from !== next) problems.push(`stage ${stage.id}: starts at lesson ${from}, expected ${next}`);
    if (to < from) problems.push(`stage ${stage.id}: ends at lesson ${to}, before it starts`);
    next = to + 1;
  }

  return problems;
}
