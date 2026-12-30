import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GREEK_KEYS, isGreekWord, isRightForm, pressKey } from '../lib/content/inflect.ts';
import type { Exercise } from '../lib/content/schemas.ts';
import { parseLabel } from '../lib/content/view.ts';
import { transliterate } from '../lib/greek/transliterate.ts';
import type { Messages } from '../lib/i18n/messages.ts';
import { playCorrect, playWrong } from '../lib/sound.ts';
import { TranslitToggle } from './Greek.tsx';
import { Icon } from './Icon.tsx';

type Inflect = Extract<Exercise, { type: 'inflect' }>;

interface Props {
  exercise: Inflect;
  fragment: string;
  t: Messages['exercise'];
  onDone: (correct: boolean) => void;
}

/** Type a form of a word, on the Greek keys below the field or a Greek keyboard. */
export function InflectExercise({ exercise, fragment, t, onDone }: Props) {
  const [typed, setTyped] = useState('');
  const [checked, setChecked] = useState(false);
  const [help, setHelp] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  /** Where the caret goes once the text of a pressed key is rendered. */
  const caret = useRef<number | null>(null);
  const correct = isRightForm(typed, exercise.forms);
  const form = exercise.forms[0] ?? '';
  const showTranslit = help || checked;

  useEffect(() => input.current?.focus({ preventScroll: true }), []);
  useLayoutEffect(() => {
    if (caret.current === null) return;
    input.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [typed]);

  const press = (key: string) => {
    const end = typed.length;
    const next = pressKey(
      typed,
      input.current?.selectionStart ?? end,
      input.current?.selectionEnd ?? end,
      key,
    );
    caret.current = next.caret;
    setTyped(next.text);
  };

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
            {exercise.greek}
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
        <p className="inflect-ask">{parseLabel(exercise.parse, t.parse.values)}</p>
        <div className="helps">
          <TranslitToggle
            shown={showTranslit}
            label={t.showTranslit}
            onToggle={() => setHelp(!help)}
          />
        </div>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (checked || !isGreekWord(typed)) return;
          setChecked(true);
          if (correct) playCorrect();
          else playWrong();
        }}
      >
        <label htmlFor="inflect-answer">{t.inflect.answer}</label>
        <input
          ref={input}
          id="inflect-answer"
          className={`inflect-answer ${checked ? (correct ? 'right' : 'wrong') : ''}`}
          lang="grc"
          inputMode="none"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          aria-describedby="inflect-hint"
          readOnly={checked}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
        />
        <p id="inflect-hint" className="small muted">
          {t.inflect.hint}
        </p>
        {!checked && (
          <>
            <div className="greek-keys inflect-keys" role="group" aria-label={t.inflect.keys}>
              {GREEK_KEYS.map((k) => (
                <button key={k} type="button" lang="grc" className="greek" onClick={() => press(k)}>
                  {k}
                </button>
              ))}
              <button type="button" onClick={() => press('')}>
                <Icon name="delete" label={t.inflect.delete} />
              </button>
            </div>
            <button type="submit" className="primary block" disabled={!isGreekWord(typed)}>
              {t.check}
            </button>
          </>
        )}
      </form>
      {checked && (
        <div className={`feedback ${correct ? 'right' : 'wrong'}`} role="status">
          <p className="verdict">{correct ? t.right : t.notQuite(form)}</p>
          <p className="recap">
            <span lang="grc" className="greek">
              {form}
            </span>
            {' · '}
            <span lang="grc-Latn">{transliterate(form)}</span>
          </p>
          <button type="button" className="primary block" autoFocus onClick={() => onDone(correct)}>
            {t.continue}
          </button>
        </div>
      )}
    </div>
  );
}
