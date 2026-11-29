import { useState } from 'react';
import type { Lesson } from '../lib/content/schemas.ts';
import {
  describeItem,
  exerciseRefs,
  lessonItemKeys,
  refKey,
  type ItemData,
} from '../lib/content/view.ts';
import type { ReviewInput } from '../lib/sync/client.ts';
import { Icon } from './Icon.tsx';
import { useLearner } from './learner.ts';
import { MatchExercise } from './MatchExercise.tsx';
import { ReadGreekExercise } from './ReadGreekExercise.tsx';

interface Props {
  lesson: Lesson;
  data: ItemData;
  next?: { id: string; title: string } | undefined;
}

function toReview(key: string, correct: boolean): ReviewInput {
  const [itemType, itemId] = key.split(':') as ['letter' | 'lemma', string];
  return { itemType, itemId, result: correct ? 'correct' : 'incorrect' };
}

export default function LessonPlayer({ lesson, data, next }: Props) {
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
        <h2 className="end-title">{lesson.title}, complete</h2>
        <p className="muted">
          {score.right} of {score.total} answers right. What you learned is alive in your memory
          now. Left alone, it will begin to fade in a day or two.
        </p>
        <div className="sheet items" aria-label="Items in this lesson">
          {items.map((i) => (
            <span key={i.key} lang="grc" className={`greek ${weak.has(i.key) ? 'weak' : ''}`}>
              {i.greek}
            </span>
          ))}
        </div>
        {weakItems.length > 0 && (
          <p className="small">
            {weakItems.map((i) => i.greek).join(', ')}{' '}
            {weakItems.length === 1
              ? 'needs another look: it will'
              : 'need another look: they will'}{' '}
            fade first.
          </p>
        )}
        {snapshot && !snapshot.user && (
          <div className="callout" data-testid="save-progress">
            <p>
              <strong>Keep what you learned</strong>
            </p>
            <p className="small">
              Right now your progress lives only in this browser. A free account keeps it, on any
              device. Just an email: no password.
            </p>
            <a className="button primary block" href="/account/">
              Create an account
            </a>
          </div>
        )}
        <p className="actions" style={{ justifyContent: 'center', marginTop: '1.25rem' }}>
          {next && (
            <a className="button" href={`/learn/${next.id}/`}>
              Next: {next.title}
            </a>
          )}
          <a className="button" href="/words/">
            Your words
          </a>
          <a className="button" href="/learn/">
            All lessons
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
        <a className="icon-link" href="/learn/" aria-label="Leave lesson">
          <Icon name="close" />
        </a>
        <div
          className="progress-track"
          role="progressbar"
          aria-label="Lesson progress"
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
      <p className="eyebrow">
        Lesson {lesson.order} · {lesson.title}
      </p>
      {exercise.type === 'match' ? (
        <MatchExercise key={exercise.id} exercise={exercise} data={data} onDone={finish} />
      ) : exercise.type === 'read-greek' ? (
        <ReadGreekExercise
          key={exercise.id}
          exercise={exercise}
          data={data}
          fragment={`fr. ${lesson.order}.${index + 1}`}
          onDone={(ok) => void finish(refsResult(ok))}
        />
      ) : (
        <p>
          This exercise type is not available yet.{' '}
          <button type="button" onClick={() => setIndex(index + 1)}>
            Skip
          </button>
        </p>
      )}
    </section>
  );
}
