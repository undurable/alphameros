import { useState } from 'react';
import type { Lesson } from '../lib/content/schemas.ts';
import type { ItemData } from '../lib/content/view.ts';
import type { ReviewInput } from '../lib/sync/client.ts';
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
  const exercise = lesson.exercises[index];

  async function finish(results: Record<string, boolean>) {
    const values = Object.values(results);
    setScore((s) => ({
      right: s.right + values.filter(Boolean).length,
      total: s.total + values.length,
    }));
    await client.record(Object.entries(results).map(([k, ok]) => toReview(k, ok)));
    setIndex((i) => i + 1);
  }

  if (!exercise) {
    return (
      <section className="lesson-end" aria-live="polite">
        <h2>Lesson complete</h2>
        <p>
          {score.right} of {score.total} answers right. These words are now alive in your memory;
          they will fade unless you come back to them.
        </p>
        {snapshot && !snapshot.user && (
          <div className="callout" data-testid="save-progress">
            <p>
              <strong>Keep what you learned.</strong> Right now your progress lives only in this
              browser. Create a free account to keep it and use it on any device.
            </p>
            <a className="button primary" href="/account/">
              Create an account
            </a>
          </div>
        )}
        <p className="actions">
          {next && (
            <a className="button primary" href={`/learn/${next.id}/`}>
              Next: {next.title}
            </a>
          )}
          <a className="button" href="/learn/">
            All lessons
          </a>
          <a className="button" href="/words/">
            Your words
          </a>
        </p>
      </section>
    );
  }

  const refsResult = (correct: boolean) =>
    Object.fromEntries(
      (exercise.type === 'match' ? exercise.pairs : exercise.itemRefs).map((r) => [
        `${r.itemType}:${r.itemId}`,
        correct,
      ]),
    );

  return (
    <section className="lesson">
      <progress
        className="lesson-progress"
        max={lesson.exercises.length}
        value={index}
        aria-label={`Exercise ${index + 1} of ${lesson.exercises.length}`}
      />
      {exercise.type === 'match' ? (
        <MatchExercise key={exercise.id} exercise={exercise} data={data} onDone={finish} />
      ) : exercise.type === 'read-greek' ? (
        <ReadGreekExercise
          key={exercise.id}
          exercise={exercise}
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
