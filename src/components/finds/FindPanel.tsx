import { useMemo, useState } from 'react';
import { FADE } from '../../lib/decay/config.ts';
import type { ItemState } from '../../lib/decay/model.ts';
import type { PlacedFind } from '../../lib/finds/content.ts';
import { findLevels, findState, findWords, type FindLevels } from '../../lib/finds/state.ts';
import { localePath, type Locale } from '../../lib/i18n/locales.ts';
import { messages } from '../../lib/i18n/messages.ts';
import { relativeTime } from '../../lib/i18n/time.ts';
import { FindScreen } from './FindScreen.tsx';

interface Props {
  locale: Locale;
  find: PlacedFind;
  items: ReadonlyMap<string, ItemState>;
  now: number;
  /** What was standing before the lesson just finished: the drawing starts from there. */
  from?: FindLevels | undefined;
}

/** A find as it stands in the learner's memory: the drawing, its words, what to do next. */
export function FindPanel({ locale, find, items, now, from }: Props) {
  const t = messages(locale).finds;
  const [chosen, setChosen] = useState<number | null>(null);
  const state = useMemo(() => findState(find, items, now), [find, items, now]);
  const levels = useMemo(() => findLevels(state), [state]);
  const words = findWords(find);
  const next = words
    .flatMap((w, i) => (w.lesson && !state.words[i]?.found ? [w.lesson] : []))
    .sort((a, b) => a.order - b.order)[0];
  const link = (p: string) => localePath(locale, p);

  const word = chosen === null ? undefined : words[chosen];
  const wordFound = chosen !== null && state.words[chosen]?.found;

  const fading = state.stage === 'fading' || state.stage === 'lost';
  return (
    <section className="find" data-testid={`find-${find.id}`} data-stage={state.stage}>
      <h2>{find.title}</h2>
      <p className="find-place">{find.place}</p>
      <FindScreen
        find={find}
        levels={levels}
        from={from}
        label={t.picture(state.found, words.length, t.stages[state.stage])}
      />
      <p className="find-text">
        {words.map((w, i) => {
          const s = state.words[i];
          const shadow = s?.faded.stage === 'shadow';
          return (
            <button
              key={i}
              type="button"
              lang={s?.found ? 'grc' : undefined}
              aria-pressed={chosen === i}
              aria-label={s?.found ? w.greek : t.notFound}
              onClick={() => setChosen(chosen === i ? null : i)}
            >
              {s?.found ? (
                s.faded.glyphs.map((g, k) => (
                  <span key={k} className={`find-${shadow ? 'lost' : g.state}`}>
                    {shadow || g.state === 'lost' ? '·' : g.ch}
                  </span>
                ))
              ) : (
                <span className="find-lost">···</span>
              )}
            </button>
          );
        })}
      </p>
      <p className="find-tip" aria-live="polite">
        {!word ? (
          t.tapWord
        ) : wordFound ? (
          <>
            <span lang="grc">{word.greek}</span>: {word.gloss}
          </>
        ) : word.lesson ? (
          t.fromLesson(word.lesson.order)
        ) : (
          t.withTheOthers
        )}
      </p>
      {state.complete && state.vitality >= FADE.strokes && (
        <>
          <p className="find-translation">{t.quote(find.translation)}</p>
          <p>{find.about}</p>
        </>
      )}
      <p>
        {state.stage === 'none'
          ? t.none
          : state.stage === 'lost'
            ? t.lost
            : !state.complete
              ? t.partial(state.found, words.length)
              : null}{' '}
        {state.stage === 'fading' && t.fading}
        {state.stage === 'vivid' &&
          state.fadesAt !== null &&
          t.fadesIn(relativeTime(state.fadesAt - now, locale))}
      </p>
      {(fading || next) && (
        <p className="actions">
          {fading && (
            <a className="find-button primary" href={link(`/review/?find=${find.id}`)}>
              {t.review}
            </a>
          )}
          {next && from === undefined && (
            <a className="find-button" href={link(`/learn/${next.id}/`)}>
              {t.nextWord(next.order)}
            </a>
          )}
        </p>
      )}
      <p className="find-source">
        {t.source[0]}
        {find.edition} (<a href={find.sourceUrl}>{t.source[1]}</a>){t.source[2]}
      </p>
    </section>
  );
}
