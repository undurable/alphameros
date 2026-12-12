import { useState } from 'react';
import type { Exercise } from '../lib/content/schemas.ts';
import { parseLabel, parseQuestions } from '../lib/content/view.ts';
import { transliterate } from '../lib/greek/transliterate.ts';
import type { Messages } from '../lib/i18n/messages.ts';
import { playCorrect, playWrong } from '../lib/sound.ts';
import { TranslitToggle } from './Greek.tsx';
import { Icon } from './Icon.tsx';

type Parse = Extract<Exercise, { type: 'parse' }>;

interface Props {
  exercise: Parse;
  fragment: string;
  t: Messages['exercise'];
  onDone: (correct: boolean) => void;
}

/** The Greek, with the form to parse marked when it sits in a sentence. */
function Marked({ greek, form }: { greek: string; form: string | undefined }) {
  const at = form ? greek.indexOf(form) : -1;
  if (!form || at < 0) return <>{greek}</>;
  return (
    <>
      {greek.slice(0, at)}
      <mark>{form}</mark>
      {greek.slice(at + form.length)}
    </>
  );
}

/** Parse a form: one row of chips per dimension (case, number…), then Check. */
export function ParseExercise({ exercise, fragment, t, onDone }: Props) {
  const questions = parseQuestions(exercise);
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const [help, setHelp] = useState(false);
  const complete = questions.every((q) => chosen[q.dimension] !== undefined);
  const correct = questions.every((q) => chosen[q.dimension] === q.answer);
  const showTranslit = help || checked;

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
            <Marked greek={exercise.greek} form={exercise.form} />
          </span>
          {showTranslit ? (
            <span lang="grc-Latn" className="translit">
              {transliterate(exercise.greek)}
            </span>
          ) : (
            <span className="translit lacuna" aria-hidden="true">
              [ · · · · · ]
            </span>
          )}
        </span>
        <div className="helps">
          <TranslitToggle
            shown={showTranslit}
            label={t.showTranslit}
            onToggle={() => setHelp(!help)}
          />
        </div>
      </div>
      {questions.map((q) => (
        <fieldset key={q.dimension} className="parse-row">
          <legend>{t.parse.dimensions[q.dimension]}</legend>
          <div className="parse-choices">
            {q.values.map((v) => {
              const picked = chosen[q.dimension] === v;
              const state = !checked ? '' : v === q.answer ? 'right' : picked ? 'wrong' : 'dim';
              return (
                <button
                  key={v}
                  type="button"
                  className={`option ${state}`}
                  aria-pressed={picked}
                  disabled={checked}
                  onClick={() => setChosen({ ...chosen, [q.dimension]: v })}
                >
                  {t.parse.values[v as keyof typeof t.parse.values]}
                  {state === 'right' && <Icon name="check" label={t.correctAnswer} size={18} />}
                  {state === 'wrong' && <Icon name="close" label={t.wrongAnswer} size={18} />}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      {!checked ? (
        <button
          type="button"
          className="primary block"
          disabled={!complete}
          onClick={() => {
            setChecked(true);
            if (correct) playCorrect();
            else playWrong();
          }}
        >
          {t.check}
        </button>
      ) : (
        <div className={`feedback ${correct ? 'right' : 'wrong'}`} role="status">
          <p className="verdict">
            {correct ? t.right : t.notQuite(parseLabel(exercise.answer, t.parse.values))}
          </p>
          <button type="button" className="primary block" autoFocus onClick={() => onDone(correct)}>
            {t.continue}
          </button>
        </div>
      )}
    </div>
  );
}
