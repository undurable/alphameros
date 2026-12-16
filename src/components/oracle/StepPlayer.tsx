import { useEffect, useState } from 'react';
import type { ItemType } from '../../lib/content/schemas.ts';
import { refKey, type ItemData } from '../../lib/content/view.ts';
import type { Locale } from '../../lib/i18n/locales.ts';
import { messages } from '../../lib/i18n/messages.ts';
import { finaleBoard, riddleBoard } from '../../lib/oracle/puzzles.ts';
import type { Oracle } from '../../lib/oracle/schemas.ts';
import type { Step } from '../../lib/oracle/steps.ts';
import { playComplete } from '../../lib/sound.ts';
import { Icon } from '../Icon.tsx';
import { getLearner } from '../learner.ts';
import { ReadGreekExercise } from '../ReadGreekExercise.tsx';
import { CryptogramPuzzle } from './CryptogramPuzzle.tsx';
import { ShiftPuzzle } from './ShiftPuzzle.tsx';
import { TilePuzzle } from './TilePuzzle.tsx';
import { TranscribePuzzle } from './TranscribePuzzle.tsx';

interface Props {
  locale: Locale;
  step: Step;
  oracle: Oracle;
  data: ItemData;
  onClose: () => void;
}

type Phase = 'puzzle' | 'interpret' | 'reward';

/**
 * One step of the oracle: decipher the tablet, say what it means (that part
 * counts for review), then the reward. Solving is recorded as an `oracle`
 * item; answers to the interpret question are recorded like any exercise.
 */
export function StepPlayer({ locale, step, oracle, data, onClose }: Props) {
  const m = messages(locale);
  const t = m.oracle;
  const [phase, setPhase] = useState<Phase>('puzzle');
  const tablet = step.kind === 'tablet' ? step.tablet : null;
  const offering = tablet && oracle.offerings.find((o) => o.id === tablet.reward.offering);

  useEffect(() => {
    if (phase === 'reward') playComplete();
    window.scrollTo({ top: 0 });
  }, [phase]);

  async function solve(interpretResults: Record<string, boolean> = {}) {
    await getLearner().client.record([
      ...Object.entries(interpretResults).map(([key, ok]) => {
        const [itemType, itemId] = key.split(':') as [ItemType, string];
        return { itemType, itemId, result: ok ? ('correct' as const) : ('incorrect' as const) };
      }),
      { itemType: 'oracle', itemId: step.id, result: 'correct' },
    ]);
    setPhase('reward');
  }

  const deciphered = () => {
    if (tablet?.interpret) setPhase('interpret');
    else void solve();
  };

  const title = tablet ? tablet.title : t.finale;
  const eyebrow = tablet
    ? `${t.act(step.act.number, step.act.title)} · ${t.tablet(tablet.order)}`
    : t.act(step.act.number, step.act.title);

  return (
    <section className="lesson oracle-step">
      {phase !== 'reward' && (
        <div className="lesson-top">
          <button type="button" className="icon-link" aria-label={t.back} onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
      )}
      <p className="eyebrow">{phase === 'interpret' ? t.interpretEyebrow : eyebrow}</p>

      {phase === 'puzzle' && (
        <>
          <h1 className="oracle-title">{title}</h1>
          <p>{tablet ? tablet.puzzle.prompt : step.kind === 'finale' && step.finale.prompt}</p>
          {step.kind === 'finale' ? (
            <TilePuzzle
              board={finaleBoard(
                step.finale,
                oracle.tablets.filter((x) => x.act === step.act.id),
              )}
              t={t}
              onSolved={() => void solve()}
            />
          ) : step.tablet.puzzle.type === 'transcribe' ? (
            <TranscribePuzzle puzzle={step.tablet.puzzle} t={t} onSolved={deciphered} />
          ) : step.tablet.puzzle.type === 'shift' ? (
            <ShiftPuzzle puzzle={step.tablet.puzzle} t={t} onSolved={deciphered} />
          ) : step.tablet.puzzle.type === 'cryptogram' ? (
            <CryptogramPuzzle
              id={step.id}
              puzzle={step.tablet.puzzle}
              t={t}
              onSolved={deciphered}
            />
          ) : (
            <>
              {step.tablet.puzzle.clue && (
                <p className="sheet tablet" lang="grc">
                  {step.tablet.puzzle.clue}
                </p>
              )}
              <TilePuzzle
                board={riddleBoard(step.id, step.tablet.puzzle)}
                t={t}
                onSolved={deciphered}
              />
            </>
          )}
        </>
      )}

      {phase === 'interpret' && tablet?.interpret && (
        <ReadGreekExercise
          exercise={tablet.interpret}
          data={data}
          t={m.exercise}
          fragment={t.tablet(tablet.order)}
          onDone={(ok) =>
            void solve(
              Object.fromEntries(tablet.interpret?.itemRefs.map((r) => [refKey(r), ok]) ?? []),
            )
          }
        />
      )}

      {phase === 'reward' && (
        <div className="lesson-end oracle-reward" aria-live="polite">
          <div className="glyph" lang="grc" aria-hidden="true">
            {tablet ? 'Ψ' : 'Ω'}
          </div>
          <h1 className="end-title">{tablet ? t.reward.title : t.reward.finaleTitle}</h1>
          {step.kind === 'finale' && (
            <p className="sheet tablet" lang="grc">
              {step.finale.answer.join(' ')}
            </p>
          )}
          <p>{tablet ? tablet.story : step.kind === 'finale' && step.finale.story}</p>
          {offering && (
            <div className="card offering">
              <p className="small muted">{t.reward.gift}</p>
              <p>
                <strong>{offering.name}</strong>
                {offering.greek && (
                  <>
                    {' · '}
                    <span lang="grc" className="greek">
                      {offering.greek}
                    </span>
                  </>
                )}
              </p>
              <p className="small">{offering.note}</p>
            </div>
          )}
          {tablet && (
            <p className="small">
              {t.reward.fragment}{' '}
              <span className="tile fragment" lang="grc">
                {tablet.reward.fragment}
              </span>
            </p>
          )}
          <button type="button" className="primary" autoFocus onClick={onClose}>
            {t.back}
          </button>
        </div>
      )}
    </section>
  );
}
