import { useMemo, useState } from 'react';
import type { Exercise } from '../lib/content/schemas.ts';
import { asksForReading, shuffle } from '../lib/content/view.ts';
import { Greek } from './Greek.tsx';

type ReadGreek = Extract<Exercise, { type: 'read-greek' }>;

interface Props {
  exercise: ReadGreek;
  onDone: (correct: boolean) => void;
}

export function ReadGreekExercise({ exercise, onDone }: Props) {
  const options = useMemo(
    () => shuffle([exercise.answers[0] ?? '', ...exercise.distractors]),
    [exercise],
  );
  const [chosen, setChosen] = useState<string | null>(null);
  const correct = chosen !== null && exercise.answers.includes(chosen);

  return (
    <div className="exercise">
      <p className="prompt">{exercise.prompt}</p>
      <div className="question">
        <Greek text={exercise.greek} translit={!asksForReading(exercise)} size="large" />
      </div>
      <div className="options" role="group" aria-label="Answers">
        {options.map((o) => {
          const state =
            chosen === null
              ? ''
              : exercise.answers.includes(o)
                ? 'right'
                : o === chosen
                  ? 'wrong'
                  : '';
          return (
            <button
              key={o}
              type="button"
              className={`option ${state}`}
              disabled={chosen !== null}
              aria-pressed={chosen === o}
              onClick={() => setChosen(o)}
            >
              {o}
            </button>
          );
        })}
      </div>
      {chosen !== null && (
        <div className={`feedback ${correct ? 'right' : 'wrong'}`} role="status">
          <p>{correct ? 'Right.' : `Not quite: ${exercise.answers[0]}.`}</p>
          <button type="button" className="primary" autoFocus onClick={() => onDone(correct)}>
            Continue
          </button>
        </div>
      )}
    </div>
  );
}
