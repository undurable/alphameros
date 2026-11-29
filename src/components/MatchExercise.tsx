import { useMemo, useState } from 'react';
import type { Exercise } from '../lib/content/schemas.ts';
import { describeItem, matchShows, refKey, shuffle, type ItemData } from '../lib/content/view.ts';
import { Greek } from './Greek.tsx';

type Match = Extract<Exercise, { type: 'match' }>;

interface Props {
  exercise: Match;
  data: ItemData;
  /** Result per item key: correct if matched without a mistake. */
  onDone: (results: Record<string, boolean>) => void;
}

export function MatchExercise({ exercise, data, onDone }: Props) {
  const show = matchShows(exercise);
  const rows = useMemo(
    () =>
      exercise.pairs.map((ref) => {
        const d = describeItem(ref, data);
        const answer = show === 'gloss' ? d.gloss : show === 'name' ? d.name : d.translit;
        return { key: refKey(ref), greek: d.greek, answer };
      }),
    [exercise, data, show],
  );
  const left = useMemo(() => shuffle(rows), [rows]);
  const right = useMemo(() => shuffle(rows), [rows]);
  const latinAnswers = show !== 'gloss';

  const [selected, setSelected] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [mistakes, setMistakes] = useState<Set<string>>(new Set());
  const [wrong, setWrong] = useState<{ left: string; right: string } | null>(null);
  const done = matched.size === rows.length;
  const byKey = (k: string) => rows.find((r) => r.key === k);

  function pick(answerKey: string) {
    if (!selected) return;
    if (answerKey === selected) {
      setMatched(new Set(matched).add(selected));
      setWrong(null);
    } else {
      setMistakes(new Set(mistakes).add(selected).add(answerKey));
      setWrong({ left: selected, right: answerKey });
    }
    setSelected(null);
  }

  const status = done
    ? mistakes.size
      ? 'All matched.'
      : 'All matched, no mistakes.'
    : wrong
      ? `${byKey(wrong.left)?.greek} is not “${byKey(wrong.right)?.answer}”. Try another.`
      : '';

  return (
    <div className="exercise">
      <div className="exercise-head">
        <h2>{exercise.prompt}</h2>
        <p className="small" style={{ margin: 0 }}>
          Choose a Greek item, then its match.
        </p>
      </div>
      <div className="match">
        <div role="group" aria-label="Greek">
          {left.map((r) => (
            <button
              key={r.key}
              type="button"
              className={`option ${matched.has(r.key) ? 'matched' : ''}`}
              disabled={matched.has(r.key)}
              aria-pressed={selected === r.key}
              data-key={r.key}
              onClick={() => {
                setSelected(r.key);
                setWrong(null);
              }}
            >
              <Greek text={r.greek} translit={show === 'gloss'} />
            </button>
          ))}
        </div>
        <div role="group" aria-label="Matches">
          {right.map((r) => (
            <button
              key={r.key}
              type="button"
              className={`option ${matched.has(r.key) ? 'matched' : ''} ${wrong?.right === r.key ? 'wrong' : ''}`}
              disabled={matched.has(r.key) || !selected}
              data-key={r.key}
              onClick={() => pick(r.key)}
            >
              <span className={latinAnswers ? 'translit' : ''}>{r.answer}</span>
            </button>
          ))}
        </div>
      </div>
      <p className={`status-line ${wrong && !done ? 'error' : 'muted'}`} role="status">
        {status}
      </p>
      {done && (
        <button
          type="button"
          className="primary block"
          autoFocus
          onClick={() => onDone(Object.fromEntries(rows.map((r) => [r.key, !mistakes.has(r.key)])))}
        >
          Continue
        </button>
      )}
    </div>
  );
}
