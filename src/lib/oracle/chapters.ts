/**
 * Progress through the oracle game. Pure: derived from content and the
 * learner's items, like lesson progress. An ending the learner has reached is
 * an `oracle:<ending id>` item with at least one review; a chapter is read
 * once one of its endings is.
 *
 * Chapters are read in order: the first unread one is the current one, open
 * once its lesson is complete. Everything after it is locked. Nothing is ever
 * lost, and a chapter already read can be read again for its other endings.
 */
import type { Lesson } from '../content/schemas.ts';
import { lessonProgress, type ItemLike } from '../content/view.ts';
import type { Chapter, Oracle, Scene, Word } from './schemas.ts';

export type ChapterState = 'read' | 'open' | 'waiting' | 'locked';
type LessonItems = Pick<Lesson, 'id' | 'letterIds' | 'lemmaIds' | 'patternIds'>;
type Ending = NonNullable<Scene['ending']>;

export const oracleKey = (endingId: string): string => `oracle:${endingId}`;

export const chaptersInOrder = (oracle: Oracle): Chapter[] =>
  [...oracle.chapters].sort((a, b) => a.number - b.number);

export const endingsOf = (chapter: Chapter): Ending[] =>
  chapter.scenes.flatMap((s) => (s.ending ? [s.ending] : []));

/** The chapter's endings the learner has reached. */
export const reachedEndings = (chapter: Chapter, items: ReadonlyMap<string, ItemLike>): Ending[] =>
  endingsOf(chapter).filter((e) => (items.get(oracleKey(e.id))?.reviews ?? 0) > 0);

/** The state of each chapter, in the order given (chaptersInOrder). */
export function chapterStates(
  chapters: readonly Chapter[],
  lessons: readonly LessonItems[],
  items: ReadonlyMap<string, ItemLike>,
): ChapterState[] {
  const byId = new Map(lessons.map((l) => [l.id, l]));
  let reachedCurrent = false;
  return chapters.map((chapter) => {
    if (reachedEndings(chapter, items).length) return 'read';
    if (reachedCurrent) return 'locked';
    reachedCurrent = true;
    const lesson = byId.get(chapter.unlockAfter);
    return lesson && lessonProgress(lesson, items) >= 1 ? 'open' : 'waiting';
  });
}

/** The chapter to read now, if there is one. */
export function openChapter(
  chapters: readonly Chapter[],
  lessons: readonly LessonItems[],
  items: ReadonlyMap<string, ItemLike>,
): Chapter | null {
  const i = chapterStates(chapters, lessons, items).indexOf('open');
  return i < 0 ? null : (chapters[i] ?? null);
}

export const sentenceOf = (words: readonly Word[]): string => words.map((w) => w.greek).join(' ');

/**
 * What the first choice after a sentence says about its words, for review.
 * Right: the words read without help are remembered. Wrong: the word that
 * decides was not. A word the learner looked up says nothing.
 */
export function reviewsFor(
  scene: Scene,
  right: boolean,
  lookedUp: ReadonlySet<number>,
): { itemType: 'lemma'; itemId: string; result: 'correct' | 'incorrect' }[] {
  const words = scene.words ?? [];
  if (!right) {
    const key = words[scene.key ?? 0];
    return key ? [{ itemType: 'lemma', itemId: key.lemma, result: 'incorrect' }] : [];
  }
  const helped = new Set([...lookedUp].map((i) => words[i]?.lemma));
  return [...new Set(words.map((w) => w.lemma))]
    .filter((id) => !helped.has(id))
    .map((itemId) => ({ itemType: 'lemma', itemId, result: 'correct' }));
}
