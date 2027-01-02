import { useEffect, useState } from 'react';
import type { Lemma, Lesson, Letter, Pattern } from '../lib/content/schemas.ts';
import { lessonItemKeys, type ItemData } from '../lib/content/view.ts';
import { localePath, type Locale } from '../lib/i18n/locales.ts';
import { messages } from '../lib/i18n/messages.ts';
import { buildReviewSession, isTaughtKey, pickForReview, SESSION_SIZE } from '../lib/srs/review.ts';
import { useLearner } from './learner.ts';
import LessonPlayer from './LessonPlayer.tsx';
import { OracleCallout } from './oracle/OracleCallout.tsx';
import type { OracleLesson } from './oracle/Oracle.tsx';
import type { Oracle } from '../lib/oracle/schemas.ts';
import type { PlacedFind } from '../lib/finds/content.ts';
import { findItemKeys } from '../lib/finds/state.ts';

interface Props {
  locale: Locale;
  letters: Letter[];
  lemmas: Lemma[];
  patterns: Pattern[];
  /** The oracle game, offered at the end of a review (docs/oracle.md). */
  oracle: Oracle;
  lessons: OracleLesson[];
  finds: PlacedFind[];
}

/**
 * A review session of the faintest items, played like a lesson; with
 * `?lesson=<id>`, of that lesson's items only (from the lesson list), its
 * weakest ones even when none is fading yet; with `?find=<id>`, of the words of
 * that find. The session is
 * built once, from the first snapshot: answers update vitality, but the
 * session in progress does not change under the learner.
 */
export default function Review({
  locale,
  letters,
  lemmas,
  patterns,
  oracle,
  lessons,
  finds,
}: Props) {
  const m = messages(locale);
  const t = m.review;
  const link = (p: string) => localePath(locale, p);
  const { snapshot } = useLearner();
  const [session, setSession] = useState<Lesson | null>(null);
  const [met, setMet] = useState(0);

  useEffect(() => {
    if (!snapshot || session) return;
    setMet([...snapshot.items.keys()].filter(isTaughtKey).length);
    const query = new URLSearchParams(window.location.search);
    const lesson = lessons.find((l) => l.id === query.get('lesson'));
    const find = finds.find((f) => f.id === query.get('find'));
    const only = find ? findItemKeys(find) : lesson ? lessonItemKeys(lesson) : null;
    const of = find ?? lesson;
    const keys = only
      ? pickForReview(snapshot.items, snapshot.now, SESSION_SIZE, Infinity, new Set(only))
      : pickForReview(snapshot.items, snapshot.now);
    const built = buildReviewSession(keys, { letters, lemmas, patterns }, t);
    setSession(of ? { ...built, title: t.lessonTitle(of.title) } : built);
  }, [snapshot, session, letters, lemmas, patterns, lessons, finds, t]);

  if (!session || !snapshot) return <p className="muted">{m.loading}</p>;
  const callout = (
    <OracleCallout locale={locale} oracle={oracle} lessons={lessons} items={snapshot.items} />
  );

  if (!session.exercises.length) {
    return (
      <section className="lesson-end">
        <h1 className="end-title">{met ? t.nothingTitle : t.title}</h1>
        <p className="muted">{met ? t.nothing : t.empty}</p>
        {callout}
        <p className="actions" style={{ justifyContent: 'center' }}>
          <a className="button primary" href={link('/learn/')}>
            {met ? m.lesson.allLessons : t.start}
          </a>
          {met > 0 && (
            <a className="button" href={link('/words/')}>
              {m.lesson.yourWords}
            </a>
          )}
        </p>
      </section>
    );
  }

  const data: ItemData = {
    letters: Object.fromEntries(letters.map((l) => [l.id, l])),
    lemmas: Object.fromEntries(lemmas.map((l) => [l.id, l])),
    patterns: Object.fromEntries(patterns.map((p) => [p.id, p])),
  };
  const reviewed = new Set(session.lemmaIds.map((id) => `lemma:${id}`));
  return (
    <LessonPlayer
      locale={locale}
      lesson={session}
      data={data}
      review
      endExtra={callout}
      finds={finds.filter((f) => findItemKeys(f).some((k) => reviewed.has(k)))}
    />
  );
}
