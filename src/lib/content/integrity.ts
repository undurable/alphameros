/**
 * Cross-file checks on parsed content. Pure: takes data, returns problems.
 */
import { transliterate } from '../greek/transliterate.ts';
import { fillGap, splitGap } from './gap.ts';
import type { Content } from './load.ts';
import type { ItemRef } from './schemas.ts';
import { exerciseRefs, lessonItemKeys, refKey } from './view.ts';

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
  const patternIds = new Set(content.patterns.map((p) => p.id));

  const dupChecks: [string, string[]][] = [
    ['letter', content.letters.map((l) => l.id)],
    ['letter order', content.letters.map((l) => String(l.order))],
    ['lemma', content.lemmas.map((l) => l.id)],
    // Lessons and practices share their addresses.
    ['lesson', [...content.lessons, ...content.practices].map((l) => l.id)],
    ['pattern', content.patterns.map((p) => p.id)],
    ['theory', content.theory.map((t) => t.id)],
    ['lesson order', content.lessons.map((l) => String(l.order))],
    ['fragment', content.fragments.map((f) => f.id)],
    ['stage', content.stages.map((s) => s.id)],
    ['stage number', content.stages.map((s) => String(s.number))],
    ['exercise', [...content.lessons, ...content.practices].flatMap((l) => l.exercises.map((e) => e.id))],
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
    const known = { letter: letterIds, lemma: lemmaIds, pattern: patternIds }[ref.itemType];
    if (!known.has(ref.itemId)) problems.push(`${where}: unknown ${ref.itemType} "${ref.itemId}"`);
  };

  for (const lesson of content.lessons) {
    const where = `lesson ${lesson.id}`;
    for (const id of lesson.letterIds) checkRef(where, { itemType: 'letter', itemId: id });
    for (const id of lesson.lemmaIds) checkRef(where, { itemType: 'lemma', itemId: id });
    for (const id of lesson.patternIds) checkRef(where, { itemType: 'pattern', itemId: id });
    for (const ex of lesson.exercises) {
      const refs = ex.type === 'match' ? ex.pairs : ex.itemRefs;
      for (const ref of refs) checkRef(`${where} / exercise ${ex.id}`, ref);
      // A match shows each item in Greek next to its meaning: a pattern has neither.
      if (ex.type === 'match' && ex.pairs.some((p) => p.itemType === 'pattern')) {
        problems.push(`${where} / exercise ${ex.id}: a match cannot pair patterns`);
      }
    }
  }

  // A practice can use only what the lessons up to its own have taught.
  for (const practice of content.practices) {
    const where = `practice ${practice.id}`;
    const after = content.lessons.find((l) => l.id === practice.after);
    if (!after) {
      problems.push(`${where}: unknown lesson "${practice.after}"`);
      continue;
    }
    const taught = new Set(
      content.lessons.filter((l) => l.order <= after.order).flatMap(lessonItemKeys),
    );
    const checkTaught = (at: string, ref: ItemRef): void => {
      if (!taught.has(refKey(ref))) {
        problems.push(`${at}: ${ref.itemType} "${ref.itemId}" is not taught by lesson ${after.order}`);
      }
    };
    for (const itemId of practice.patternIds) checkTaught(where, { itemType: 'pattern', itemId });
    for (const ex of practice.exercises) {
      for (const ref of exerciseRefs(ex)) checkTaught(`${where} / exercise ${ex.id}`, ref);
      if (ex.type === 'match' && ex.pairs.some((p) => p.itemType === 'pattern')) {
        problems.push(`${where} / exercise ${ex.id}: a match cannot pair patterns`);
      }
    }
  }

  for (const p of content.patterns) {
    for (const id of p.related) {
      if (!patternIds.has(id)) problems.push(`pattern ${p.id}: unknown related pattern "${id}"`);
      if (id === p.id) problems.push(`pattern ${p.id}: related to itself`);
    }
  }

  // Theory can be opened during an exercise: an example must not be one of the sentences asked about.
  const asked = new Map<string, string>();
  for (const ex of [...content.lessons, ...content.practices].flatMap((l) => l.exercises)) {
    const gap = ex.type === 'fill-ending' ? splitGap(ex.text) : null;
    if (gap) asked.set(fillGap(gap), ex.id);
    else if ('greek' in ex) asked.set(ex.greek, ex.id);
  }
  for (const t of content.theory) {
    if (!patternIds.has(t.id)) problems.push(`theory ${t.id}: unknown pattern`);
    for (const { greek } of t.sections.flatMap((s) => s.examples)) {
      const ex = asked.get(greek);
      if (ex) problems.push(`theory ${t.id}: "${greek}" is the sentence of exercise ${ex}`);
    }
  }

  // A lemma's or pattern's stage is the one of the first lesson that introduces it.
  const stageNumbers = new Set(content.stages.map((s) => s.number));
  const stageOfLesson = (order: number) =>
    content.stages.find((s) => s.lessons.from <= order && order <= s.lessons.to)?.number;
  const firstLesson = new Map<string, number>();
  for (const lesson of [...content.lessons].sort((a, b) => b.order - a.order)) {
    for (const id of lesson.lemmaIds) firstLesson.set(`lemma:${id}`, lesson.order);
    for (const id of lesson.patternIds) firstLesson.set(`pattern:${id}`, lesson.order);
  }
  const staged = [
    ...content.lemmas.map((l) => ({ kind: 'lemma', id: l.id, stage: l.stage })),
    ...content.patterns.map((p) => ({ kind: 'pattern', id: p.id, stage: p.stage })),
  ];
  for (const { kind, id, stage } of staged) {
    if (content.stages.length && !stageNumbers.has(stage)) {
      problems.push(`${kind} ${id}: unknown stage ${stage}`);
      continue;
    }
    const order = firstLesson.get(`${kind}:${id}`);
    const expected = order === undefined ? undefined : stageOfLesson(order);
    if (expected !== undefined && expected !== stage) {
      problems.push(`${kind} ${id}: stage ${stage}, but lesson ${order} introduces it in stage ${expected}`);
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
