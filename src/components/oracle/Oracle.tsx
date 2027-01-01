import { useEffect, useMemo, useState } from 'react';
import { vitalityAt } from '../../lib/decay/model.ts';
import { localePath, type Locale } from '../../lib/i18n/locales.ts';
import { messages } from '../../lib/i18n/messages.ts';
import {
  chaptersInOrder,
  chapterStates,
  endingsOf,
  reachedEndings,
  sentenceOf,
} from '../../lib/oracle/chapters.ts';
import type { Oracle as OracleContent } from '../../lib/oracle/schemas.ts';
import { FadingWord } from '../FadingWord.tsx';
import { useLearner } from '../learner.ts';
import { ChapterPlayer } from './ChapterPlayer.tsx';
import { GiftDrawing } from './drawings.tsx';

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
}

/** The hash that opens the current chapter at once (the review's link). */
export const PLAY_HASH = '#play';

/**
 * The oracle game: the chapter to read now on top, then the story so far and
 * the treasury of gifts. A chapter replaces the page until the learner goes
 * back to the cave.
 */
export default function Oracle({ locale, oracle, lessons }: Props) {
  const m = messages(locale);
  const t = m.oracle;
  const { snapshot } = useLearner();
  const chapters = useMemo(() => chaptersInOrder(oracle), [oracle]);
  /** The chapter being read, and how many times it was started again. */
  const [playing, setPlaying] = useState<{ id: string; run: number } | null>(null);
  const items = snapshot?.items ?? new Map();
  const states = chapterStates(chapters, lessons, items);
  const currentIndex = states.findIndex((s) => s === 'open' || s === 'waiting');
  const current = chapters[currentIndex];

  // Arriving from the review's "go to the oracle": open the current chapter straight away.
  const [autoplay, setAutoplay] = useState(() => window.location.hash === PLAY_HASH);
  useEffect(() => {
    if (!autoplay || !snapshot) return;
    setAutoplay(false);
    history.replaceState(null, '', window.location.pathname);
    if (current && states[currentIndex] === 'open') setPlaying({ id: current.id, run: 0 });
  }, [autoplay, snapshot, current, currentIndex, states]);

  if (!snapshot) return <p className="muted">{m.loading}</p>;

  const chapter = playing && chapters.find((c) => c.id === playing.id);
  if (chapter) {
    return (
      <ChapterPlayer
        key={`${chapter.id}-${playing.run}`}
        locale={locale}
        chapter={chapter}
        oracle={oracle}
        onClose={() => {
          setPlaying(null);
          window.scrollTo({ top: 0 });
        }}
        onReplay={() => setPlaying({ id: chapter.id, run: playing.run + 1 })}
      />
    );
  }

  const waitingLesson = lessons.find((l) => l.id === current?.unlockAfter);
  const read = chapters.filter((_, i) => states[i] === 'read');
  const reached = new Set(read.flatMap((c) => reachedEndings(c, items).map((e) => e.offering)));
  const gifts = chapters
    .flatMap(endingsOf)
    .flatMap((e) => oracle.offerings.filter((o) => o.id === e.offering && reached.has(o.id)));

  return (
    <>
      <h1>{t.title}</h1>
      <p className="muted">{t.intro}</p>

      <div className="callout" data-testid="oracle-current">
        {!current ? (
          <p>{t.allDone}</p>
        ) : (
          <>
            <p className="eyebrow">{t.current}</p>
            <p>
              <strong>{t.chapter(current.number, current.title)}</strong>
            </p>
            {states[currentIndex] === 'open' ? (
              <button
                type="button"
                className="button primary block"
                onClick={() => setPlaying({ id: current.id, run: 0 })}
              >
                {t.play}
              </button>
            ) : (
              waitingLesson && (
                <>
                  <p className="small">{t.waiting(waitingLesson.order, waitingLesson.title)}</p>
                  <a
                    className="button block"
                    href={localePath(locale, `/learn/${waitingLesson.id}/`)}
                  >
                    {t.toLesson}
                  </a>
                </>
              )
            )}
          </>
        )}
      </div>

      {read.length > 0 && (
        <section className="oracle-story">
          <h2>{t.soFar}</h2>
          <p className="small muted">{t.soFarHint}</p>
          <ol className="oracle-chapters">
            {read.map((c) => (
              <li key={c.id}>
                <p className="lesson-title">{t.chapter(c.number, c.title)}</p>
                {c.scenes.map(
                  (s) =>
                    s.words && (
                      <p key={s.id} className="oracle-said">
                        <FadingWord
                          id={`oracle:${c.id}-${s.id}`}
                          text={sentenceOf(s.words)}
                          vitality={Math.min(
                            ...s.words.map((w) =>
                              vitalityAt(items.get(`lemma:${w.lemma}`), snapshot.now),
                            ),
                          )}
                          hint={t.hold}
                        />
                      </p>
                    ),
                )}
                <div className="oracle-chapter-foot">
                  <span className="small muted">
                    {t.endings(reachedEndings(c, items).length, endingsOf(c).length)}
                  </span>
                  <button type="button" onClick={() => setPlaying({ id: c.id, run: 0 })}>
                    {t.readAgain}
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="oracle-treasury">
        <h2>{t.treasury}</h2>
        {gifts.length ? (
          <ul className="gifts">
            {gifts.map((g) => (
              <li key={g.id}>
                <GiftDrawing name={g.drawing} />
                <div>
                  <p>
                    <strong>{g.name}</strong>
                    {' · '}
                    <span lang="grc" className="greek">
                      {g.greek}
                    </span>
                  </p>
                  <p className="small muted">{g.note}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="small muted">{t.treasuryEmpty}</p>
        )}
      </section>
    </>
  );
}
