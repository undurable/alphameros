import { useMemo, useState } from 'react';
import type { Exercise } from '../lib/content/schemas.ts';
import { describeItem, matchShows, refKey, shuffle, type ItemData } from '../lib/content/view.ts';
import type { Messages } from '../lib/i18n/messages.ts';
import { playCorrect, playWrong } from '../lib/sound.ts';
import { Greek, TranslitToggle } from './Greek.tsx';

type Match = Extract<Exercise, { type: 'match' }>;

interface Props {
  exercise: Match;
  data: ItemData;
  t: Messages['exercise'];
  /** Result per item key: correct if matched without a mistake. */
  onDone: (results: Record<string, boolean>) => void;
}

export function MatchExercise({ exercise, data, t, onDone }: Props) {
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

  // Transliteration is help the learner asks for, and only where it is not
  // the answer being matched.
  const canHelp = show === 'gloss';
  const [help, setHelp] = useState(false);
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
      playCorrect();
    } else {
      setMistakes(new Set(mistakes).add(selected).add(answerKey));
      setWrong({ left: selected, right: answerKey });
      playWrong();
    }
    setSelected(null);
  }

  const status = done
    ? mistakes.size
      ? t.allMatched
      : t.allMatchedClean
    : wrong
      ? t.notThis(byKey(wrong.left)?.greek ?? '', byKey(wrong.right)?.answer ?? '')
      : '';

  return (
    <div className="exercise">
      <div className="exercise-head">
        <h2>{exercise.prompt}</h2>
        <p className="small" style={{ margin: 0 }}>
          {t.matchHint}
        </p>
      </div>
      {canHelp && (
        <div className="helps">
          <TranslitToggle shown={help} label={t.showTranslit} onToggle={() => setHelp(!help)} />
        </div>
      )}
      <div className="match">
        <div role="group" aria-label={t.greek} data-column="greek">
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
              <Greek text={r.greek} translit={canHelp && help} />
            </button>
          ))}
        </div>
        <div role="group" aria-label={t.matches} data-column="matches">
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
          {t.continue}
        </button>
      )}
    </div>
  );
}
