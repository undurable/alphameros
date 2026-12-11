/** Pure helpers that turn content + learner state into what the UI shows. */
import { transliterate } from '../greek/transliterate.ts';
import type { Exercise, Gender, ItemRef, Lemma, Lesson, Letter, Stage } from './schemas.ts';

export interface ItemLike {
  reviews: number;
}

export const refKey = (r: ItemRef): string => `${r.itemType}:${r.itemId}`;

/** Every item a lesson teaches. */
export function lessonItemKeys(lesson: Pick<Lesson, 'letterIds' | 'lemmaIds'>): string[] {
  return [...lesson.letterIds.map((id) => `letter:${id}`), ...lesson.lemmaIds.map((id) => `lemma:${id}`)];
}

/** Share of a lesson's items reviewed at least once, in [0, 1]. */
export function lessonProgress(
  lesson: Pick<Lesson, 'letterIds' | 'lemmaIds'>,
  items: ReadonlyMap<string, ItemLike>,
): number {
  const keys = lessonItemKeys(lesson);
  if (!keys.length) return 0;
  return keys.filter((k) => (items.get(k)?.reviews ?? 0) > 0).length / keys.length;
}

/**
 * Where a returning learner picks up: null if nothing has been started yet,
 * 'done' if every lesson is complete, otherwise the first lesson not complete.
 */
export function resumeLesson<L extends Pick<Lesson, 'letterIds' | 'lemmaIds'>>(
  lessons: readonly L[],
  items: ReadonlyMap<string, ItemLike>,
): L | 'done' | null {
  const progress = lessons.map((l) => lessonProgress(l, items));
  if (!progress.some((p) => p > 0)) return null;
  return lessons[progress.findIndex((p) => p < 1)] ?? 'done';
}

/** Items an exercise reviews. */
export function exerciseRefs(ex: Exercise): ItemRef[] {
  return ex.type === 'match' ? ex.pairs : ex.itemRefs;
}

/** What the right-hand column of a match shows: explicit, or by item type. */
export function matchShows(ex: Extract<Exercise, { type: 'match' }>): 'translit' | 'name' | 'gloss' {
  return ex.show ?? (ex.pairs.every((p) => p.itemType === 'lemma') ? 'gloss' : 'translit');
}

/**
 * True when showing the transliteration would give the answer away
 * (the exercise asks how to read the Greek).
 */
export function asksForReading(ex: Exercise): boolean {
  if (ex.type === 'match') return matchShows(ex) !== 'gloss';
  if (ex.type === 'read-greek' || ex.type === 'type-translit') {
    const reading = transliterate(ex.greek);
    return ex.answers.some((a) => a.toLowerCase() === reading.toLowerCase());
  }
  return false;
}

export type ItemData = { letters: Record<string, Letter>; lemmas: Record<string, Lemma> };

/** Greek, transliteration and meaning for any item. */
export function describeItem(ref: ItemRef, data: ItemData): { greek: string; translit: string; name: string; gloss: string } {
  if (ref.itemType === 'letter') {
    const l = data.letters[ref.itemId];
    if (!l) throw new Error(`unknown letter ${ref.itemId}`);
    return { greek: `${l.upper} ${l.lower}`, translit: l.translit, name: l.name.translit, gloss: l.sound };
  }
  const w = data.lemmas[ref.itemId];
  if (!w) throw new Error(`unknown lemma ${ref.itemId}`);
  return { greek: w.greek, translit: w.translit, name: w.translit, gloss: w.gloss };
}

const ARTICLE: Record<Gender, string> = { m: 'ὁ', f: 'ἡ', n: 'τό', mf: 'ὁ/ἡ' };

/** The rest of a noun's dictionary entry after the lemma ("λόγου, ὁ"), or null for other words. */
export function dictionaryTail(lemma: Pick<Lemma, 'genitive' | 'gender'>): string | null {
  if (!lemma.genitive || !lemma.gender) return null;
  return `${lemma.genitive}, ${ARTICLE[lemma.gender]}`;
}

/** Pick only the letters and lemmas a lesson needs (to keep page payloads small). */
export function itemDataFor(refs: readonly ItemRef[], all: { letters: Letter[]; lemmas: Lemma[] }): ItemData {
  const want = new Set(refs.map(refKey));
  return {
    letters: Object.fromEntries(all.letters.filter((l) => want.has(`letter:${l.id}`)).map((l) => [l.id, l])),
    lemmas: Object.fromEntries(all.lemmas.filter((l) => want.has(`lemma:${l.id}`)).map((l) => [l.id, l])),
  };
}

/** Fisher–Yates with an injected random source (tests pass a seeded one). */
export function shuffle<T>(xs: readonly T[], random: () => number = Math.random): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

/**
 * The stages that still have lessons to be written, each with the range that
 * is left: a stage half written keeps only its missing lessons.
 */
export function upcomingStages(stages: Stage[], lessons: Pick<Lesson, 'order'>[]): Stage[] {
  const last = Math.max(0, ...lessons.map((l) => l.order));
  return stages
    .filter((s) => s.lessons.to > last)
    .map((s) => ({ ...s, lessons: { from: Math.max(s.lessons.from, last + 1), to: s.lessons.to } }));
}
