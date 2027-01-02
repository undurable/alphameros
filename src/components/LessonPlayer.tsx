import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ItemType, Lesson, Theory } from '../lib/content/schemas.ts';
import {
  describeItem,
  dictionaryTail,
  exerciseRefs,
  lessonItemKeys,
  lessonProgress,
  refKey,
  reviewFirst,
  theoryPatterns,
  type ItemData,
} from '../lib/content/view.ts';
import { localePath, type Locale } from '../lib/i18n/locales.ts';
import { messages } from '../lib/i18n/messages.ts';
import { playComplete } from '../lib/sound.ts';
import type { ReviewInput, Snapshot } from '../lib/sync/client.ts';
import { translitNeeded } from '../lib/content/scaffold.ts';
import { vitalityAt } from '../lib/decay/model.ts';
import { lettersToReinforce } from '../lib/srs/review.ts';
import type { PlacedFind } from '../lib/finds/content.ts';
import { FindAtEnd } from './finds/FindAtEnd.tsx';
import { Icon } from './Icon.tsx';
import { getLearner, useSnapshot } from './learner.ts';
import { FillEndingExercise } from './FillEndingExercise.tsx';
import { InflectExercise } from './InflectExercise.tsx';
import { MatchExercise } from './MatchExercise.tsx';
import { ParseExercise } from './ParseExercise.tsx';
import { PatternTable } from './PatternTable.tsx';
import { ReadGreekExercise } from './ReadGreekExercise.tsx';
import { SoundToggle } from './SoundPicker.tsx';
import { TheoryButton, TheoryDetails } from './Theory.tsx';
import { TranslitReveal } from './TranslitReveal.tsx';

interface Props {
  locale: Locale;
  lesson: Lesson;
  data: ItemData;
  /** The longer explanations of the patterns in `data`, by pattern id. */
  theory?: Record<string, Theory>;
  next?: { id: string; title: string } | undefined;
  /** The optional practices that come after this lesson, offered at its end. */
  practices?: { id: string; title: string }[];
  /** An optional practice: `lesson.order` is the lesson it comes after. */
  practice?: boolean;
  /** Review session: no intro, no "next lesson", review wording. */
  review?: boolean;
  /** Shown on the last screen, before the links (the review's oracle callout). */
  endExtra?: ReactNode;
  /** Every lesson, to suggest reviewing a fading one before this lesson starts. */
  lessons?: LessonRef[];
  /** The ancient finds these words bring back, shown on the last screen. */
  finds?: PlacedFind[];
}

/** What the player needs of the other lessons. */
export interface LessonRef {
  id: string;
  order: number;
  title: string;
  letterIds: string[];
  lemmaIds: string[];
  patternIds: string[];
}

function toReview(key: string, correct: boolean): ReviewInput {
  const [itemType, itemId] = key.split(':') as [ItemType, string];
  return { itemType, itemId, result: correct ? 'correct' : 'incorrect' };
}

export default function LessonPlayer({
  locale,
  lesson,
  data,
  theory = {},
  next,
  practices = [],
  practice = false,
  review = false,
  endExtra,
  lessons = [],
  finds = [],
}: Props) {
  const m = messages(locale);
  const t = m.lesson;
  const link = (p: string) => localePath(locale, p);
  const snapshot = useSnapshot();
  const [started, setStarted] = useState(review);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState({ right: 0, total: 0 });
  /** The exercises being played: the whole lesson, then only the ones to redo. */
  const [queue, setQueue] = useState(lesson.exercises);
  const [retrying, setRetrying] = useState(false);
  /** Item keys missed in the latest attempt at each exercise, by exercise id. */
  const [missed, setMissed] = useState<Record<string, string[]>>({});
  /** Letters already reinforced by reading in this lesson or session. */
  const reinforced = useRef(new Set<string>());
  /** The learner's memory before the first answer: what the finds looked like. */
  const [before, setBefore] = useState<Snapshot | null>(null);
  const exercise = queue[index];
  const total = queue.length;
  const weak = new Set(Object.values(missed).flat());
  const toRedo = lesson.exercises.filter((e) => missed[e.id]?.length);
  const heading = review || practice ? lesson.title : `${lesson.order}. ${lesson.title}`;

  const ended = started && !exercise;
  useEffect(() => {
    if (ended) playComplete();
  }, [ended]);

  async function finish(exerciseId: string, results: Record<string, boolean>) {
    const entries = Object.entries(results);
    // The score is the first pass; redoing an exercise only clears its mistakes.
    if (!retrying) {
      setScore((s) => ({
        right: s.right + entries.filter(([, ok]) => ok).length,
        total: s.total + entries.length,
      }));
    }
    setMissed((w) => ({
      ...w,
      [exerciseId]: entries.filter(([, ok]) => !ok).map(([k]) => k),
    }));
    // Reading Greek right reinforces the letters it is written with (docs/decisions.md, 2026-12-17).
    const done = lesson.exercises.find((e) => e.id === exerciseId);
    const letters = done
      ? lettersToReinforce(done, results, data, snapshot?.items ?? new Map(), reinforced.current)
      : [];
    for (const id of letters) reinforced.current.add(id);
    // A review starts at once, maybe before the snapshot is loaded: take it at the first answer.
    setBefore((b) => b ?? snapshot);
    await getLearner().client.record([
      ...entries.map(([k, ok]) => toReview(k, ok)),
      ...letters.map((itemId) => ({
        itemType: 'letter' as const,
        itemId,
        result: 'correct' as const,
      })),
    ]);
    setIndex((i) => i + 1);
    window.scrollTo({ top: 0 });
  }

  if (!started) {
    return (
      <LessonIntro
        locale={locale}
        lesson={lesson}
        data={data}
        theory={theory}
        snapshot={snapshot}
        lessons={lessons}
        practice={practice}
        onStart={() => {
          setStarted(true);
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  if (!exercise) {
    const items = lessonItemKeys(lesson).map((key) => {
      const [itemType, itemId] = key.split(':') as [ItemType, string];
      const d = describeItem({ itemType, itemId }, data);
      return {
        key,
        greek: itemType === 'letter' ? (data.letters[itemId]?.lower ?? d.greek) : d.greek,
      };
    });
    const weakItems = items.filter((i) => weak.has(i.key));
    return (
      <section className="lesson-end" aria-live="polite">
        <h1 className="visually-hidden">{heading}</h1>
        <div className="glyph" lang="grc" aria-hidden="true">
          Ω
        </div>
        <h2 className="end-title">{t.complete(lesson.title)}</h2>
        <p className="muted">{t.score(score.right, score.total)}</p>
        <div className="sheet items" aria-label={t.items}>
          {items.map((i) => (
            <span key={i.key} lang="grc" className={`greek ${weak.has(i.key) ? 'weak' : ''}`}>
              {i.greek}
            </span>
          ))}
        </div>
        {weakItems.length > 0 && (
          <p className="small">
            {weakItems.map((i) => i.greek).join(', ')} {t.weak(weakItems.length)}
          </p>
        )}
        {toRedo.length > 0 && (
          <p>
            <button
              type="button"
              className="button primary"
              onClick={() => {
                setQueue(toRedo);
                setRetrying(true);
                setIndex(0);
                window.scrollTo({ top: 0 });
              }}
            >
              {t.redo(toRedo.length)}
            </button>
          </p>
        )}
        {snapshot && finds.length > 0 && (
          <FindAtEnd locale={locale} finds={finds} before={before} snapshot={snapshot} />
        )}
        {endExtra}
        {snapshot && !snapshot.user && (
          <div className="callout" data-testid="save-progress">
            <p>
              <strong>{t.keepTitle}</strong>
            </p>
            <p className="small">{t.keepText}</p>
            <a className="button primary block" href={link('/account/')}>
              {t.createAccount}
            </a>
          </div>
        )}
        <p className="actions" style={{ justifyContent: 'center', marginTop: '1.25rem' }}>
          {practices.map((x) => (
            <a key={x.id} className="button" href={link(`/learn/${x.id}/`)}>
              {t.practice.link(x.title)}
            </a>
          ))}
          {next && (
            <a className="button" href={link(`/learn/${next.id}/`)}>
              {t.next(next.title)}
            </a>
          )}
          <a className="button" href={link('/words/')}>
            {t.yourWords}
          </a>
          <a className="button" href={link('/learn/')}>
            {t.allLessons}
          </a>
        </p>
      </section>
    );
  }

  const refsResult = (correct: boolean) =>
    Object.fromEntries(exerciseRefs(exercise).map((r) => [refKey(r), correct]));
  const fragment = review
    ? `rev. ${lesson.exercises.indexOf(exercise) + 1}`
    : `${practice ? 'ex.' : 'fr.'} ${lesson.order}.${lesson.exercises.indexOf(exercise) + 1}`;

  // Not in a review, which asks about the very tables the theory shows.
  const patterns = review
    ? []
    : theoryPatterns(exercise, lesson).flatMap((id) => data.patterns[id] ?? []);

  return (
    <section className="lesson">
      <h1 className="visually-hidden">{heading}</h1>
      <div className="lesson-top">
        <a className="icon-link" href={link('/learn/')} aria-label={t.leave}>
          <Icon name="close" />
        </a>
        <div
          className="progress-track"
          role="progressbar"
          aria-label={t.progress}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={index}
        >
          <div className="progress-fill" style={{ width: `${(index / total) * 100}%` }} />
        </div>
        <span className="progress-count">
          {index + 1}/{total}
        </span>
        <SoundToggle label={t.mute} />
      </div>
      <div className="lesson-line">
        <p className="eyebrow">
          {review
            ? retrying
              ? m.review.redoEyebrow
              : m.review.eyebrow
            : practice
              ? retrying
                ? t.practice.redoEyebrow
                : t.practice.eyebrow(lesson.title)
              : retrying
                ? t.redoEyebrow(lesson.order)
                : t.eyebrow(lesson.order, lesson.title)}
        </p>
        {patterns.length > 0 && (
          <TheoryButton key={exercise.id} patterns={patterns} theory={theory} t={t} />
        )}
      </div>
      {exercise.type === 'match' ? (
        <MatchExercise
          key={exercise.id}
          exercise={exercise}
          data={data}
          t={m.exercise}
          onDone={(results) => void finish(exercise.id, results)}
        />
      ) : exercise.type === 'read-greek' ? (
        <ReadGreekExercise
          key={exercise.id}
          exercise={exercise}
          data={data}
          t={m.exercise}
          fragment={fragment}
          onDone={(ok) => void finish(exercise.id, refsResult(ok))}
        />
      ) : exercise.type === 'parse' ? (
        <ParseExercise
          key={exercise.id}
          exercise={exercise}
          t={m.exercise}
          fragment={fragment}
          onDone={(ok) => void finish(exercise.id, refsResult(ok))}
        />
      ) : exercise.type === 'fill-ending' ? (
        <FillEndingExercise
          key={exercise.id}
          exercise={exercise}
          t={m.exercise}
          fragment={fragment}
          onDone={(ok) => void finish(exercise.id, refsResult(ok))}
        />
      ) : exercise.type === 'inflect' ? (
        <InflectExercise
          key={exercise.id}
          exercise={exercise}
          t={m.exercise}
          fragment={fragment}
          onDone={(ok) => void finish(exercise.id, refsResult(ok))}
        />
      ) : (
        <p>
          {t.unavailable}{' '}
          <button type="button" onClick={() => setIndex(index + 1)}>
            {t.skip}
          </button>
        </p>
      )}
    </section>
  );
}

/**
 * The lesson's first screen: title, objectives and the items it introduces.
 * Rendered at build time too, so the page has real content without JavaScript;
 * "Start" hands over to the exercises.
 */
function LessonIntro({
  locale,
  lesson,
  data,
  theory,
  snapshot,
  lessons,
  practice,
  onStart,
}: {
  locale: Locale;
  lesson: Lesson;
  data: ItemData;
  theory: Record<string, Theory>;
  snapshot: Snapshot | null;
  lessons: LessonRef[];
  practice: boolean;
  onStart: () => void;
}) {
  const t = messages(locale).lesson.intro;
  const tp = messages(locale).lesson.practice;
  // A lesson not yet complete suggests reviewing a fading one first; it never blocks.
  const first =
    snapshot && !practice && lessonProgress(lesson, snapshot.items) < 1
      ? reviewFirst(
          lessons.filter((l) => l.id !== lesson.id),
          snapshot.items,
          snapshot.now,
        )
      : null;
  const allLetters = Object.values(data.letters);
  // No learner state yet (first render, server render): show the transliteration.
  const letterVitality = (id: string) =>
    snapshot ? vitalityAt(snapshot.items.get(`letter:${id}`), snapshot.now) : 0;
  const letters = lesson.letterIds.flatMap((id) => data.letters[id] ?? []);
  const words = lesson.lemmaIds.flatMap((id) => data.lemmas[id] ?? []);
  const patterns = lesson.patternIds.flatMap((id) => data.patterns[id] ?? []);
  return (
    <section className="lesson-intro">
      <p className="eyebrow">
        {(practice ? tp.introEyebrow : t.eyebrow)(lesson.order, lesson.exercises.length)}
      </p>
      <h1>{lesson.title}</h1>
      <h2>{practice ? tp.objectives : t.objectives}</h2>
      <ul className="objectives">
        {lesson.objectives.map((o) => (
          <li key={o}>{o}</li>
        ))}
      </ul>
      {first && (
        <div className="callout" data-testid="review-first">
          <p>
            <strong>{t.reviewFirst(first.title)}</strong>
          </p>
          <p className="small">{t.reviewFirstHint}</p>
          <a className="button" href={localePath(locale, `/review/?lesson=${first.id}`)}>
            {t.reviewIt}
          </a>
        </div>
      )}
      <p className="actions intro-actions">
        <button type="button" className="button primary" onClick={onStart}>
          {practice ? tp.start : t.start}
        </button>
        <a className="button" href={localePath(locale, '/learn/')}>
          {messages(locale).lesson.allLessons}
        </a>
      </p>
      <h2>{practice ? tp.meet : t.meet}</h2>
      {letters.length > 0 && (
        <ul className="intro-letters" aria-label={t.letters}>
          {letters.map((l) => (
            <li key={l.id}>
              <span lang="grc" className="greek">
                {l.upper} {l.lower}
              </span>
              <span className="intro-name">
                <span lang="grc-Latn">{l.name.translit}</span> · {l.translit}
              </span>
              <span className="intro-sound">{l.sound}</span>
            </li>
          ))}
        </ul>
      )}
      {words.length > 0 && (
        <ul className="words intro-words" aria-label={t.words}>
          {words.map((w) => (
            <li key={w.id}>
              <span className="word-main">
                <span lang="grc" className="greek">
                  {w.greek}
                  {dictionaryTail(w) && <span className="dict-tail">, {dictionaryTail(w)}</span>}
                </span>
                <span className="gloss">
                  <TranslitReveal
                    text={w.translit}
                    shown={translitNeeded(w.greek, allLetters, letterVitality)}
                    label={messages(locale).exercise.showTranslit}
                  />{' '}
                  · {w.gloss}
                </span>
                {w.derivatives.length > 0 && (
                  <span className="derivatives">
                    {t.derivatives}: {w.derivatives.join(', ')}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {patterns.length > 0 && (
        <div className="intro-patterns" aria-label={t.patterns}>
          {patterns.map((p) => (
            <PatternTable key={p.id} pattern={p}>
              <TheoryDetails theory={theory[p.id]} label={messages(locale).lesson.theoryMore} />
            </PatternTable>
          ))}
        </div>
      )}
    </section>
  );
}
