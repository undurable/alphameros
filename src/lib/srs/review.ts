/**
 * Review sessions: which items to review, and the exercises that review them.
 * Pure functions; time and randomness are passed in.
 */
import type { Exercise, Lemma, Lesson, Letter, Pattern } from '../content/schemas.ts';
import {
  cellParse,
  exerciseGreek,
  exerciseRefs,
  lettersIn,
  patternCells,
  refKey,
  type ItemData,
  type ItemLike,
} from '../content/view.ts';
import { FADE } from '../decay/config.ts';
import { vitalityAt, type ItemState } from '../decay/model.ts';

/**
 * Vitality below this counts as "fading" (lesson list, word list, review):
 * the same point where a word starts to pale on screen.
 */
export const FADING = FADE.pale;
/** Items in one review session: about five minutes. */
export const SESSION_SIZE = 10;

/**
 * Items the course teaches, and so reviews: not `oracle` steps, which are
 * progress in the game (docs/oracle.md) and never fade.
 */
export const isTaughtKey = (key: string): boolean => !key.startsWith('oracle:');

/**
 * Item keys to review, faintest first: only items already met and below the
 * fading threshold, and only those in `only` when given (one lesson's items).
 */
export function pickForReview(
  items: ReadonlyMap<string, ItemState>,
  now: number,
  limit = SESSION_SIZE,
  below: number = FADING,
  only?: ReadonlySet<string>,
): string[] {
  return [...items.entries()]
    .filter(([key]) => isTaughtKey(key) && (!only || only.has(key)))
    .map(([key, state]) => ({ key, v: vitalityAt(state, now) }))
    .filter((x) => x.v < below)
    .sort((a, b) => a.v - b.v || a.key.localeCompare(b.key))
    .slice(0, limit)
    .map((x) => x.key);
}

/**
 * Letters that reading an exercise reinforces (docs/decisions.md,
 * 2026-12-17): the letters of the Greek it shows, when every answer was
 * right. Only letters already met (reading does not teach new ones), not the
 * exercise's own items (they are recorded anyway), and not those already
 * reinforced in this lesson or session (`done`).
 */
export function lettersToReinforce(
  ex: Exercise,
  results: Readonly<Record<string, boolean>>,
  data: ItemData,
  items: ReadonlyMap<string, ItemLike>,
  done: ReadonlySet<string>,
): string[] {
  const answers = Object.values(results);
  if (!answers.length || answers.some((ok) => !ok)) return [];
  const own = new Set(exerciseRefs(ex).map(refKey));
  return lettersIn(exerciseGreek(ex, data), Object.values(data.letters)).filter((id) => {
    const key = `letter:${id}`;
    return !own.has(key) && !done.has(id) && (items.get(key)?.reviews ?? 0) > 0;
  });
}

export interface ReviewPrompts {
  title: string;
  objective: string;
  /** Prompt for "what does this word mean?" */
  meaning: string;
  /** Prompt for "which sound is this letter?" */
  sound: string;
  /** Prompt for "which form is this?" (patterns), given the pattern's title. */
  form: (title: string) => string;
}

/** Up to `n` distinct values from `pool`, other than `exclude`, in random order. */
function pick(pool: string[], exclude: string, n: number, random: () => number): string[] {
  const unique = [...new Set(pool)].filter((x) => x !== exclude);
  for (let i = unique.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [unique[i], unique[j]] = [unique[j] as string, unique[i] as string];
  }
  return unique.slice(0, n);
}

/**
 * A lesson-shaped review session for `keys`, one exercise per item, in the
 * given order (faintest first). Meanings for words, sounds for letters,
 * the form of a cell for patterns (a `parse` when the table gives parse
 * codes, otherwise its label among the other cells' labels); distractors come
 * from the rest of the course, words of the same part of speech first.
 */
export function buildReviewSession(
  keys: readonly string[],
  content: { letters: readonly Letter[]; lemmas: readonly Lemma[]; patterns: readonly Pattern[] },
  prompts: ReviewPrompts,
  random: () => number = Math.random,
): Lesson {
  const letters = new Map(content.letters.map((l) => [l.id, l]));
  const lemmas = new Map(content.lemmas.map((l) => [l.id, l]));
  const patterns = new Map(content.patterns.map((p) => [p.id, p]));
  const exercises: Exercise[] = [];

  for (const key of keys) {
    const [itemType, itemId] = key.split(':') as [string, string];
    if (itemType === 'lemma') {
      const w = lemmas.get(itemId);
      if (!w) continue;
      const others = content.lemmas.filter((o) => o.id !== w.id);
      const samePos = others.filter((o) => o.pos === w.pos).map((o) => o.gloss);
      let distractors = pick(samePos, w.gloss, 3, random);
      if (distractors.length < 3) {
        const rest = others.map((o) => o.gloss).filter((g) => !distractors.includes(g));
        distractors = [...distractors, ...pick(rest, w.gloss, 3 - distractors.length, random)];
      }
      exercises.push({
        id: `review-${itemId}`,
        type: 'read-greek',
        prompt: prompts.meaning,
        greek: w.greek,
        answers: [w.gloss],
        distractors,
        itemRefs: [{ itemType: 'lemma', itemId }],
      });
    } else if (itemType === 'pattern') {
      const p = patterns.get(itemId);
      const cells = p ? patternCells(p) : [];
      if (!p || cells.length < 2) continue;
      const cell = cells[Math.floor(random() * cells.length)] as (typeof cells)[number];
      // Name the form by its parts (case, number…) when the table says what they are.
      const parse = cellParse(cells, cell);
      if (parse) {
        exercises.push({
          id: `review-${itemId}`,
          type: 'parse',
          prompt: prompts.form(p.title),
          greek: cell.form,
          answer: parse.answer,
          choices: parse.choices as Extract<Exercise, { type: 'parse' }>['choices'],
          itemRefs: [{ itemType: 'pattern', itemId }],
        });
        continue;
      }
      exercises.push({
        id: `review-${itemId}`,
        type: 'read-greek',
        prompt: prompts.form(p.title),
        greek: cell.form,
        answers: [cell.label],
        distractors: pick(
          cells.map((c) => c.label),
          cell.label,
          3,
          random,
        ),
        itemRefs: [{ itemType: 'pattern', itemId }],
      });
    } else if (itemType === 'letter') {
      const l = letters.get(itemId);
      if (!l) continue;
      const pool = content.letters.map((o) => o.translit);
      exercises.push({
        id: `review-${itemId}`,
        type: 'read-greek',
        prompt: prompts.sound,
        greek: l.lower,
        answers: [l.translit],
        distractors: pick(pool, l.translit, 3, random),
        itemRefs: [{ itemType: 'letter', itemId }],
      });
    }
  }

  const ids = (type: string) =>
    keys.filter((k) => k.startsWith(`${type}:`)).map((k) => k.slice(type.length + 1));
  return {
    id: 'review',
    order: 0,
    title: prompts.title,
    objectives: [prompts.objective],
    letterIds: ids('letter').filter((id) => letters.has(id)),
    lemmaIds: ids('lemma').filter((id) => lemmas.has(id)),
    patternIds: ids('pattern').filter((id) => patterns.has(id)),
    exercises,
  };
}
