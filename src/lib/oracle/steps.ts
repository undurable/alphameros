/**
 * Progress through the oracle game. Pure: derived from content and the
 * learner's items, like lesson progress. A solved step is an `oracle:<id>`
 * item with at least one review.
 *
 * The game is one path: each act's tablets in order, then the act's finale.
 * The first unsolved step is the current one; it is open once its lesson is
 * complete (a finale is open as soon as it is reached). Everything after it
 * is locked. Nothing is ever lost: a solved step stays solved.
 */
import type { Lesson } from '../content/schemas.ts';
import { lessonProgress, type ItemLike } from '../content/view.ts';
import type { Act, Finale, Oracle, Tablet } from './schemas.ts';

export type Step =
  | { kind: 'tablet'; id: string; act: Act; tablet: Tablet }
  | { kind: 'finale'; id: string; act: Act; finale: Finale };

export type StepState = 'solved' | 'open' | 'waiting' | 'locked';

export const oracleKey = (id: string): string => `oracle:${id}`;

/** Every step of the game, in the order they are played. */
export function oracleSteps(oracle: Oracle): Step[] {
  const steps: Step[] = [];
  for (const act of [...oracle.acts].sort((a, b) => a.number - b.number)) {
    const tablets = oracle.tablets
      .filter((t) => t.act === act.id)
      .sort((a, b) => a.order - b.order);
    for (const tablet of tablets) steps.push({ kind: 'tablet', id: tablet.id, act, tablet });
    if (act.finale) steps.push({ kind: 'finale', id: act.finale.id, act, finale: act.finale });
  }
  return steps;
}

export const isSolved = (id: string, items: ReadonlyMap<string, ItemLike>): boolean =>
  (items.get(oracleKey(id))?.reviews ?? 0) > 0;

/**
 * The state of every step: solved; open (the current step, ready to play);
 * waiting (the current step, but its lesson is not complete yet); locked.
 */
export function stepStates(
  steps: readonly Step[],
  lessons: readonly Pick<Lesson, 'id' | 'letterIds' | 'lemmaIds' | 'patternIds'>[],
  items: ReadonlyMap<string, ItemLike>,
): StepState[] {
  const byId = new Map(lessons.map((l) => [l.id, l]));
  let reachedCurrent = false;
  return steps.map((step) => {
    if (isSolved(step.id, items)) return 'solved';
    if (reachedCurrent) return 'locked';
    reachedCurrent = true;
    if (step.kind === 'finale') return 'open';
    const lesson = byId.get(step.tablet.unlockAfter);
    return lesson && lessonProgress(lesson, items) >= 1 ? 'open' : 'waiting';
  });
}

/** The step to play now, if there is one. */
export function openStep(
  steps: readonly Step[],
  lessons: readonly Pick<Lesson, 'id' | 'letterIds' | 'lemmaIds' | 'patternIds'>[],
  items: ReadonlyMap<string, ItemLike>,
): Step | null {
  const states = stepStates(steps, lessons, items);
  const i = states.indexOf('open');
  return i < 0 ? null : (steps[i] ?? null);
}
