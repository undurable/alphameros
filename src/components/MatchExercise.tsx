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

  const [selected, setSelected] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [mistakes, setMistakes] = useState<Set<string>>(new Set());
  const [wrongFlash, setWrongFlash] = useState<string | null>(null);
  const done = matched.size === rows.length;

  function pick(answerKey: string) {
    if (!selected) return;
    if (answerKey === selected) {
      setMatched(new Set(matched).add(selected));
    } else {
      setMistakes(new Set(mistakes).add(selected).add(answerKey));
      setWrongFlash(answerKey);
    }
    setSelected(null);
  }

  return (
    <div className="exercise">
      <p className="prompt">{exercise.prompt}</p>
      <p className="hint">Choose a Greek item, then its match.</p>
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
                setWrongFlash(null);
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
              className={`option ${matched.has(r.key) ? 'matched' : ''} ${wrongFlash === r.key ? 'wrong' : ''}`}
              disabled={matched.has(r.key) || !selected}
              data-key={r.key}
              onClick={() => pick(r.key)}
            >
              {r.answer}
            </button>
          ))}
        </div>
      </div>
      {done && (
        <div className="feedback right" role="status">
          <p>{mistakes.size ? 'All matched.' : 'All matched, no mistakes.'}</p>
          <button
            type="button"
            className="primary"
            autoFocus
            onClick={() =>
              onDone(Object.fromEntries(rows.map((r) => [r.key, !mistakes.has(r.key)])))
            }
          >
            Continue
          </button>
        </div>
      )}
    </div>
  );
}
