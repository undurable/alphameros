/** Checks, translation and lesson links of the finds. Pure: takes data, returns problems. */
import type { Lemma, Lesson } from '../content/schemas.ts';
import type { Locale } from '../i18n/locales.ts';
import type { Find, FindsTranslation, FindWord } from './schemas.ts';

export function checkFinds(
  finds: readonly Find[],
  content: { lemmas: readonly Lemma[]; lessons: readonly Lesson[] },
): string[] {
  const problems: string[] = [];
  const known = new Set(content.lemmas.map((l) => l.id));
  const taught = new Set(content.lessons.flatMap((l) => l.lemmaIds));
  const seen = new Set<string>();
  for (const find of finds) {
    if (seen.has(find.id)) problems.push(`duplicate find id: ${find.id}`);
    seen.add(find.id);
    const lemmas = find.lines.flat().flatMap((w) => w.lemma ?? []);
    if (!lemmas.length) problems.push(`find ${find.id}: no word of the course brings it back`);
    for (const id of new Set(lemmas)) {
      if (!known.has(id)) problems.push(`find ${find.id}: unknown lemma "${id}"`);
      else if (!taught.has(id)) problems.push(`find ${find.id}: no lesson teaches "${id}"`);
    }
  }
  return problems;
}

/** Apply a translation; every translatable text must be there. */
export function localizeFinds(
  finds: readonly Find[],
  tr: FindsTranslation,
  locale: Locale,
): { finds: Find[]; problems: string[] } {
  const problems: string[] = [];
  const out = finds.map((find) => {
    const t = tr[find.id];
    if (!t) {
      problems.push(`${locale}: find ${find.id}: missing`);
      return find;
    }
    const { glosses, ...texts } = t;
    const count = find.lines.flat().length;
    if (glosses.length !== count)
      problems.push(
        `${locale}: find ${find.id}: expected ${count} gloss(es), got ${glosses.length}`,
      );
    let i = 0;
    const lines = find.lines.map((line) =>
      line.map((w) => ({ ...w, gloss: glosses[i++] ?? w.gloss })),
    );
    return { ...find, ...texts, lines };
  });
  const ids = new Set(finds.map((f) => f.id));
  for (const id of Object.keys(tr))
    if (!ids.has(id)) problems.push(`${locale}: finds: unknown id "${id}"`);
  return { finds: out, problems };
}

/** The lesson that teaches a word of a find. */
export interface FindLesson {
  id: string;
  order: number;
  title: string;
}
export interface PlacedWord extends FindWord {
  lesson?: FindLesson;
}
export interface PlacedFind extends Omit<Find, 'lines'> {
  lines: PlacedWord[][];
}

/** Each word with the first lesson that teaches it. */
export function placeFind(find: Find, lessons: readonly Lesson[]): PlacedFind {
  const inOrder = [...lessons].sort((a, b) => a.order - b.order);
  return {
    ...find,
    lines: find.lines.map((line) =>
      line.map((w) => {
        const l = w.lemma ? inOrder.find((x) => x.lemmaIds.includes(w.lemma as string)) : undefined;
        return l ? { ...w, lesson: { id: l.id, order: l.order, title: l.title } } : w;
      }),
    ),
  };
}
