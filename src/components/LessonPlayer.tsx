import { useState } from 'react';
import type { Lesson } from '../lib/content/schemas.ts';
import {
  describeItem,
  exerciseRefs,
  lessonItemKeys,
  refKey,
  type ItemData,
} from '../lib/content/view.ts';
import { localePath, type Locale } from '../lib/i18n/locales.ts';
import { messages } from '../lib/i18n/messages.ts';
import type { ReviewInput } from '../lib/sync/client.ts';
import { Icon } from './Icon.tsx';
import { useLearner } from './learner.ts';
import { MatchExercise } from './MatchExercise.tsx';
import { ReadGreekExercise } from './ReadGreekExercise.tsx';

interface Props {
  locale: Locale;
  lesson: Lesson;
  data: ItemData;
  next?: { id: string; title: string } | undefined;
}

function toReview(key: string, correct: boolean): ReviewInput {
  const [itemType, itemId] = key.split(':') as ['letter' | 'lemma', string];
  return { itemType, itemId, result: correct ? 'correct' : 'incorrect' };
}

export default function LessonPlayer({ locale, lesson, data, next }: Props) {
  const m = messages(locale);
  const t = m.lesson;
  const link = (p: string) => localePath(locale, p);
  const { client, snapshot } = useLearner();
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState({ right: 0, total: 0 });
  const [weak, setWeak] = useState<Set<string>>(new Set());
  const exercise = lesson.exercises[index];
  const total = lesson.exercises.length;

  async function finish(results: Record<string, boolean>) {
    const entries = Object.entries(results);
    setScore((s) => ({
      right: s.right + entries.filter(([, ok]) => ok).length,
      total: s.total + entries.length,
    }));
    setWeak((w) => {
      const n = new Set(w);
      for (const [k, ok] of entries) if (!ok) n.add(k);
      return n;
    });
    await client.record(entries.map(([k, ok]) => toReview(k, ok)));
    setIndex((i) => i + 1);
    window.scrollTo({ top: 0 });
  }

  if (!exercise) {
    const items = lessonItemKeys(lesson).map((key) => {
      const [itemType, itemId] = key.split(':') as ['letter' | 'lemma', string];
      const d = describeItem({ itemType, itemId }, data);
      return {
        key,
        greek: itemType === 'letter' ? (data.letters[itemId]?.lower ?? d.greek) : d.greek,
      };
    });
    const weakItems = items.filter((i) => weak.has(i.key));
    return (
      <section className="lesson-end" aria-live="polite">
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

  return (
    <section className="lesson">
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
      </div>
      <p className="eyebrow">{t.eyebrow(lesson.order, lesson.title)}</p>
      {exercise.type === 'match' ? (
        <MatchExercise
          key={exercise.id}
          exercise={exercise}
          data={data}
          t={m.exercise}
          onDone={finish}
        />
      ) : exercise.type === 'read-greek' ? (
        <ReadGreekExercise
          key={exercise.id}
          exercise={exercise}
          data={data}
          t={m.exercise}
          fragment={`fr. ${lesson.order}.${index + 1}`}
          onDone={(ok) => void finish(refsResult(ok))}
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
