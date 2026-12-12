import { useMemo, useState } from 'react';
import { fillGap, splitGap } from '../lib/content/gap.ts';
import type { Exercise } from '../lib/content/schemas.ts';
import { shuffle } from '../lib/content/view.ts';
import { transliterate } from '../lib/greek/transliterate.ts';
import type { Messages } from '../lib/i18n/messages.ts';
import { playCorrect, playWrong } from '../lib/sound.ts';
import { TranslitToggle } from './Greek.tsx';
import { Icon } from './Icon.tsx';

type FillEnding = Extract<Exercise, { type: 'fill-ending' }>;

interface Props {
  exercise: FillEnding;
  fragment: string;
  t: Messages['exercise'];
  onDone: (correct: boolean) => void;
}

/** Complete a word with its missing ending, chosen among a few. */
export function FillEndingExercise({ exercise, fragment, t, onDone }: Props) {
  // The schema guarantees exactly one gap.
  const gap = splitGap(exercise.text) ?? { before: exercise.text, ending: '', after: '' };
  const options = useMemo(
    () => shuffle([gap.ending, ...exercise.distractors]),
    [exercise, gap.ending],
  );
  const [chosen, setChosen] = useState<string | null>(null);
  const [help, setHelp] = useState(false);
  const correct = chosen === gap.ending;
  // The reading of the sentence with the gap still open: [ · · ] stands for the ending.
  const reading = `${transliterate(gap.before)}[ · · ]${transliterate(gap.after)}`;

  return (
    <div className="exercise">
      <div className="exercise-head">
        <h2>{exercise.prompt}</h2>
      </div>
      <div className="sheet question">
        <span className="frag" aria-hidden="true">
          {fragment}
        </span>
        <span className="greek-block greek-large">
          <span lang="grc" className="greek">
            {gap.before}
            {chosen === null ? (
              <span className="gap" aria-label={t.gap}>
                [ · · ]
              </span>
            ) : (
              <mark className={correct ? 'right' : 'wrong'}>{chosen}</mark>
            )}
            {gap.after}
          </span>
          {chosen !== null ? (
            <span lang="grc-Latn" className="translit">
              {transliterate(fillGap(gap, chosen))}
            </span>
          ) : help ? (
            <span lang="grc-Latn" className="translit">
              {reading}
            </span>
          ) : (
            <span className="translit lacuna" aria-hidden="true">
              [ · · · · · ]
            </span>
          )}
        </span>
        <div className="helps">
          <TranslitToggle
            shown={help || chosen !== null}
            label={t.showTranslit}
            onToggle={() => setHelp(!help)}
          />
        </div>
      </div>
      <div className="options" role="group" aria-label={t.endings}>
        {options.map((o) => {
          const state =
            chosen === null ? '' : o === gap.ending ? 'right' : o === chosen ? 'wrong' : 'dim';
          return (
            <button
              key={o}
              type="button"
              className={`option ${state}`}
              disabled={chosen !== null}
              aria-pressed={chosen === o}
              onClick={() => {
                setChosen(o);
                if (o === gap.ending) playCorrect();
                else playWrong();
              }}
            >
              <span lang="grc" className="greek">
                -{o}
              </span>
              {state === 'right' && <Icon name="check" label={t.correctAnswer} size={18} />}
              {state === 'wrong' && <Icon name="close" label={t.wrongAnswer} size={18} />}
            </button>
          );
        })}
      </div>
      {chosen !== null && (
        <div className={`feedback ${correct ? 'right' : 'wrong'}`} role="status">
          <p className="verdict">{correct ? t.right : t.notQuite(`-${gap.ending}`)}</p>
          <p className="recap">
            <span lang="grc" className="greek">
              {fillGap(gap)}
            </span>
            {exercise.translation && (
              <>
                {' · '}
                {exercise.translation}
              </>
            )}
          </p>
          <button type="button" className="primary block" autoFocus onClick={() => onDone(correct)}>
            {t.continue}
          </button>
        </div>
      )}
    </div>
  );
}
