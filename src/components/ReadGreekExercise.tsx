import { useMemo, useState } from 'react';
import type { Exercise } from '../lib/content/schemas.ts';
import { asksForReading, describeItem, shuffle, type ItemData } from '../lib/content/view.ts';
import type { Messages } from '../lib/i18n/messages.ts';
import { Greek, TranslitToggle } from './Greek.tsx';
import { playCorrect, playWrong } from '../lib/sound.ts';
import { Icon } from './Icon.tsx';

type ReadGreek = Extract<Exercise, { type: 'read-greek' }>;

interface Props {
  exercise: ReadGreek;
  data: ItemData;
  /** Fragment label shown on the sheet, e.g. "fr. 5.7". */
  fragment: string;
  t: Messages['exercise'];
  onDone: (correct: boolean) => void;
}

/** First sense of a gloss, for the compact word breakdown. */
const shortGloss = (g: string) => g.split(/[,;(]/)[0]?.trim() ?? g;

export function ReadGreekExercise({ exercise, data, fragment, t, onDone }: Props) {
  const options = useMemo(
    () => shuffle([exercise.answers[0] ?? '', ...exercise.distractors]),
    [exercise],
  );
  const reading = asksForReading(exercise);
  const words = exercise.itemRefs
    .filter((r) => r.itemType === 'lemma')
    .map((r) => ({ id: r.itemId, ...describeItem(r, data) }));
  const [chosen, setChosen] = useState<string | null>(null);
  const [help, setHelp] = useState(false);
  const correct = chosen !== null && exercise.answers.includes(chosen);

  return (
    <div className="exercise">
      <div className="exercise-head">
        <h2>{exercise.prompt}</h2>
      </div>
      <div className="sheet question">
        <span className="frag" aria-hidden="true">
          {fragment}
        </span>
        {/* Greek first: the transliteration is help the learner asks for, and
            it is shown anyway once they have answered. When the reading is
            the question, there is no help to give. */}
        <Greek
          text={exercise.greek}
          translit={!reading && (help || chosen !== null)}
          lacuna={!reading}
          size="large"
        />
        {!reading && (
          <div className="helps">
            <TranslitToggle
              shown={help || chosen !== null}
              label={t.showTranslit}
              onToggle={() => setHelp(!help)}
            />
          </div>
        )}
      </div>
      <div className="options" role="group" aria-label={t.answers}>
        {options.map((o) => {
          const isAnswer = exercise.answers.includes(o);
          const state = chosen === null ? '' : isAnswer ? 'right' : o === chosen ? 'wrong' : 'dim';
          return (
            <button
              key={o}
              type="button"
              className={`option ${state}`}
              disabled={chosen !== null}
              aria-pressed={chosen === o}
              onClick={() => {
                setChosen(o);
                if (isAnswer) playCorrect();
                else playWrong();
              }}
            >
              <span className={reading ? 'translit' : ''} lang={reading ? 'grc-Latn' : undefined}>
                {o}
              </span>
              {state === 'right' && <Icon name="check" label={t.correctAnswer} size={18} />}
              {state === 'wrong' && <Icon name="close" label={t.wrongAnswer} size={18} />}
            </button>
          );
        })}
      </div>
      {chosen !== null && (
        <div className={`feedback ${correct ? 'right' : 'wrong'}`} role="status">
          <p className="verdict">{correct ? t.right : t.notQuite(exercise.answers[0] ?? '')}</p>
          {/* Recap: Greek, how it reads, what it means. */}
          {words.length === 1 && words[0] && (
            <p className="recap">
              <span lang="grc" className="greek">
                {words[0].greek}
              </span>
              {' · '}
              <span lang="grc-Latn" className="translit">
                {words[0].translit}
              </span>
              {' · '}
              {words[0].gloss}
            </p>
          )}
          {words.length > 1 && (
            <ul className="breakdown" aria-label={t.breakdown}>
              {words.map((w) => (
                <li key={w.id}>
                  <span lang="grc" className="greek">
                    {w.greek}
                  </span>
                  <span lang="grc-Latn" className="translit">
                    {w.translit}
                  </span>
                  <span>{shortGloss(w.gloss)}</span>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="primary block" autoFocus onClick={() => onDone(correct)}>
            {t.continue}
          </button>
        </div>
      )}
    </div>
  );
}
