import { useEffect, useMemo, useState } from 'react';
import type { ItemData } from '../../lib/content/view.ts';
import { vitalityAt } from '../../lib/decay/model.ts';
import { localePath, type Locale } from '../../lib/i18n/locales.ts';
import { messages } from '../../lib/i18n/messages.ts';
import type { Oracle as OracleContent } from '../../lib/oracle/schemas.ts';
import {
  oracleKey,
  oracleSteps,
  stepStates,
  type Step,
  type StepState,
} from '../../lib/oracle/steps.ts';
import { FadingWord } from '../FadingWord.tsx';
import { useLearner } from '../learner.ts';
import { StepPlayer } from './StepPlayer.tsx';

export interface OracleLesson {
  id: string;
  order: number;
  title: string;
  letterIds: string[];
  lemmaIds: string[];
  patternIds: string[];
}

interface Props {
  locale: Locale;
  oracle: OracleContent;
  lessons: OracleLesson[];
  /** The items the tablets' questions refer to. */
  data: ItemData;
}

/** The hash that opens the current step at once (the review's link). */
export const PLAY_HASH = '#play';

/**
 * The oracle game: the cave, act by act, with the current tablet on top and
 * the treasury of gifts below. Playing a step replaces the page until the
 * learner goes back to the cave.
 */
export default function Oracle({ locale, oracle, lessons, data }: Props) {
  const m = messages(locale);
  const t = m.oracle;
  const link = (p: string) => localePath(locale, p);
  const { snapshot } = useLearner();
  const steps = useMemo(() => oracleSteps(oracle), [oracle]);
  const [playing, setPlaying] = useState<Step | null>(null);
  const items = snapshot?.items ?? new Map();
  const states = stepStates(steps, lessons, items);
  const currentIndex = states.findIndex((s) => s === 'open' || s === 'waiting');
  const current = steps[currentIndex];

  // Arriving from the review's "go to the oracle": open the current step straight away.
  const [autoplay, setAutoplay] = useState(() => window.location.hash === PLAY_HASH);
  useEffect(() => {
    if (!autoplay || !snapshot) return;
    setAutoplay(false);
    history.replaceState(null, '', window.location.pathname);
    if (current && states[currentIndex] === 'open') setPlaying(current);
  }, [autoplay, snapshot, current, currentIndex, states]);

  if (!snapshot) return <p className="muted">{m.loading}</p>;

  if (playing) {
    return (
      <StepPlayer
        key={playing.id}
        locale={locale}
        step={playing}
        oracle={oracle}
        data={data}
        onClose={() => {
          setPlaying(null);
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  const waitingLesson =
    current?.kind === 'tablet'
      ? lessons.find((l) => l.id === current.tablet.unlockAfter)
      : undefined;
  const solvedTablets = steps.filter((s, i) => s.kind === 'tablet' && states[i] === 'solved');
  const gifts = solvedTablets.flatMap((s) =>
    s.kind === 'tablet' ? oracle.offerings.filter((o) => o.id === s.tablet.reward.offering) : [],
  );
  /** How alive a solved tablet's words are: the faintest of them. */
  const vitalityOf = (s: Step) =>
    s.kind === 'tablet' && s.tablet.interpret
      ? Math.min(
          ...s.tablet.interpret.itemRefs.map((r) =>
            vitalityAt(items.get(`${r.itemType}:${r.itemId}`), snapshot.now),
          ),
        )
      : 1;

  return (
    <>
      <h1>{t.title}</h1>
      <p className="muted">{t.intro}</p>

      <div className="callout" data-testid="oracle-current">
        {!current ? (
          <p>{t.allDone}</p>
        ) : (
          <>
            <p className="eyebrow">
              {t.act(current.act.number, current.act.title)} ·{' '}
              {current.kind === 'tablet' ? t.current : t.finale}
            </p>
            {current.kind === 'tablet' && (
              <p>
                <strong>{current.tablet.title}</strong>
              </p>
            )}
            {states[currentIndex] === 'open' ? (
              <button
                type="button"
                className="button primary block"
                onClick={() => setPlaying(current)}
              >
                {current.kind === 'tablet' ? t.play : t.playFinale}
              </button>
            ) : (
              waitingLesson && (
                <>
                  <p className="small">{t.waiting(waitingLesson.order, waitingLesson.title)}</p>
                  <a className="button block" href={link(`/learn/${waitingLesson.id}/`)}>
                    {t.toLesson}
                  </a>
                </>
              )
            )}
          </>
        )}
      </div>

      {[...oracle.acts]
        .sort((a, b) => a.number - b.number)
        .map((act) => {
          const own = steps
            .map((s, i) => ({ s, state: states[i] as StepState }))
            .filter((x) => x.s.act.id === act.id);
          // An act is shown once the learner has reached it.
          if (own.every((x) => x.state === 'locked')) return null;
          return (
            <section key={act.id} className="oracle-act">
              <h2>{t.act(act.number, act.title)}</h2>
              <p className="small muted">{act.intro}</p>
              <ol className="oracle-steps">
                {own.map(({ s, state }) => (
                  <li key={s.id} className={`oracle-step-${state}`}>
                    <span className="lesson-glyph" lang="grc" aria-hidden="true">
                      {state === 'solved'
                        ? s.kind === 'tablet'
                          ? s.tablet.reward.fragment.slice(0, 1)
                          : 'Ω'
                        : '·'}
                    </span>
                    <span className="lesson-text">
                      <span className="lesson-title">
                        {state === 'locked'
                          ? t.locked
                          : s.kind === 'tablet'
                            ? s.tablet.title
                            : t.finale}
                      </span>
                      {state === 'solved' && s.kind === 'tablet' && s.tablet.interpret && (
                        <span className="lesson-sub">
                          <FadingWord
                            id={oracleKey(s.id)}
                            text={s.tablet.interpret.greek}
                            vitality={vitalityOf(s)}
                            hint={t.hold}
                          />
                        </span>
                      )}
                      {state === 'solved' && s.kind === 'finale' && (
                        <span className="lesson-sub greek" lang="grc">
                          {s.finale.answer.join(' ')}
                        </span>
                      )}
                    </span>
                    {state === 'solved' && <span className="lesson-tag done">{t.solved}</span>}
                  </li>
                ))}
              </ol>
            </section>
          );
        })}

      <section className="oracle-treasury">
        <h2>{t.treasury}</h2>
        {gifts.length ? (
          <>
            <p className="small muted">{t.treasuryHint}</p>
            <ul className="words">
              {gifts.map((g) => (
                <li key={g.id}>
                  <span className="word-main">
                    <span>
                      <strong>{g.name}</strong>
                      {g.greek && (
                        <>
                          {' · '}
                          <span lang="grc" className="greek">
                            {g.greek}
                          </span>
                        </>
                      )}
                    </span>
                    <span className="gloss">{g.note}</span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="small muted">{t.treasuryEmpty}</p>
        )}
      </section>
    </>
  );
}
