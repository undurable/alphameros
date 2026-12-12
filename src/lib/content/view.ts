/** Pure helpers that turn content + learner state into what the UI shows. */
import { transliterate } from '../greek/transliterate.ts';
import {
  PARSE_DIMENSIONS,
  PARSE_ORDER,
  type Exercise,
  type Gender,
  type ItemRef,
  type Lemma,
  type Lesson,
  type Letter,
  type ParseAnswer,
  type ParseDimension,
  type Pattern,
  type Stage,
} from './schemas.ts';

export interface ItemLike {
  reviews: number;
}

export const refKey = (r: ItemRef): string => `${r.itemType}:${r.itemId}`;

type LessonItems = Pick<Lesson, 'letterIds' | 'lemmaIds'> & Partial<Pick<Lesson, 'patternIds'>>;

/** Every item a lesson teaches. */
export function lessonItemKeys(lesson: LessonItems): string[] {
  return [
    ...lesson.letterIds.map((id) => `letter:${id}`),
    ...lesson.lemmaIds.map((id) => `lemma:${id}`),
    ...(lesson.patternIds ?? []).map((id) => `pattern:${id}`),
  ];
}

/** Share of a lesson's items reviewed at least once, in [0, 1]. */
export function lessonProgress(
  lesson: LessonItems,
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
export function resumeLesson<L extends LessonItems>(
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

export type ItemData = {
  letters: Record<string, Letter>;
  lemmas: Record<string, Lemma>;
  patterns: Record<string, Pattern>;
};

/** Greek, transliteration and meaning for any item. */
export function describeItem(ref: ItemRef, data: ItemData): { greek: string; translit: string; name: string; gloss: string } {
  if (ref.itemType === 'letter') {
    const l = data.letters[ref.itemId];
    if (!l) throw new Error(`unknown letter ${ref.itemId}`);
    return { greek: `${l.upper} ${l.lower}`, translit: l.translit, name: l.name.translit, gloss: l.sound };
  }
  if (ref.itemType === 'pattern') {
    const p = data.patterns[ref.itemId];
    if (!p) throw new Error(`unknown pattern ${ref.itemId}`);
    const greek = patternSample(p);
    const translit = transliterate(greek);
    return { greek, translit, name: p.title, gloss: p.title };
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

export interface PatternCell {
  form: string;
  /** "accusative plural": row label, and column heading when there are several. */
  label: string;
  /** The cell's parse codes, when the pattern gives them. */
  parse?: ParseAnswer;
}

/**
 * A `parse` question about one cell, asking only what varies in the table
 * and offering only the values found there; null when the table's codes
 * cannot tell every cell apart (then review falls back to the labels).
 */
export function cellParse(
  cells: readonly PatternCell[],
  cell: PatternCell,
): { answer: ParseAnswer; choices: Partial<Record<ParseDimension, string[]>> } | null {
  const codes = cells.map((c) => c.parse);
  if (!cell.parse || codes.some((c) => !c)) return null;
  const parses = codes as ParseAnswer[];
  const varying = PARSE_ORDER.filter((d) => new Set(parses.map((c) => c[d])).size > 1);
  if (!varying.length || varying.some((d) => parses.some((c) => c[d] === undefined))) return null;
  const key = (c: ParseAnswer) => varying.map((d) => c[d]).join('|');
  if (new Set(parses.map(key)).size !== parses.length) return null;
  const answer: Record<string, string> = {};
  const choices: Partial<Record<ParseDimension, string[]>> = {};
  for (const d of varying) {
    answer[d] = cell.parse[d] as string;
    choices[d] = PARSE_DIMENSIONS[d].filter((v) => parses.some((c) => c[d] === v));
  }
  return { answer: answer as ParseAnswer, choices };
}

/** The form that stands for a pattern (word list, feedback): its first cell. */
export function patternSample(p: Pattern): string {
  return p.table.rows[0]?.forms[0] ?? p.title;
}

/**
 * The cells of a pattern's table with the label that names each one
 * ("acc. plural", or just "acc." with one column). Forms found in more than
 * one cell are left out: they cannot be asked about.
 */
export function patternCells(p: Pattern): PatternCell[] {
  const { columns, columnParse, rows } = p.table;
  const cells = rows.flatMap((row) =>
    row.forms.map((form, i) => ({
      form,
      label: columns.length > 1 ? `${row.label} ${columns[i] ?? ''}`.trim() : row.label,
      // Row and column codes together; none when the rows have none.
      ...(row.parse ? { parse: { ...row.parse, ...columnParse?.[i] } } : {}),
    })),
  );
  const count = new Map<string, number>();
  for (const c of cells) count.set(c.form, (count.get(c.form) ?? 0) + 1);
  return cells.filter((c) => count.get(c.form) === 1);
}

/** Pick only the items a lesson needs (to keep page payloads small). */
export function itemDataFor(
  refs: readonly ItemRef[],
  all: { letters: Letter[]; lemmas: Lemma[]; patterns: Pattern[] },
): ItemData {
  const want = new Set(refs.map(refKey));
  const only = <T extends { id: string }>(type: string, xs: T[]) =>
    Object.fromEntries(xs.filter((x) => want.has(`${type}:${x.id}`)).map((x) => [x.id, x]));
  return {
    letters: only('letter', all.letters),
    lemmas: only('lemma', all.lemmas),
    patterns: only('pattern', all.patterns),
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

/** The dimensions a parse exercise asks about, in grammar order, with the values offered. */
export function parseQuestions(
  ex: Extract<Exercise, { type: 'parse' }>,
): { dimension: ParseDimension; values: readonly string[]; answer: string }[] {
  return PARSE_ORDER.flatMap((dimension) => {
    const answer = ex.answer[dimension];
    if (answer === undefined) return [];
    const values = (ex.choices[dimension] as readonly string[] | undefined) ?? PARSE_DIMENSIONS[dimension];
    return [{ dimension, values, answer }];
  });
}

/** A parse answer in words, in grammar order: "accusative singular". */
export function parseLabel(answer: ParseAnswer, values: Record<string, string>): string {
  return PARSE_ORDER.flatMap((d) => {
    const v = answer[d];
    return v === undefined ? [] : [values[v] ?? v];
  }).join(' ');
}
