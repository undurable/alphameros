import { useEffect, useState } from 'react';
import type { Lemma, Lesson, Letter, Pattern } from '../lib/content/schemas.ts';
import type { ItemData } from '../lib/content/view.ts';
import { localePath, type Locale } from '../lib/i18n/locales.ts';
import { messages } from '../lib/i18n/messages.ts';
import { buildReviewSession, pickForReview } from '../lib/srs/review.ts';
import { useLearner } from './learner.ts';
import LessonPlayer from './LessonPlayer.tsx';

interface Props {
  locale: Locale;
  letters: Letter[];
  lemmas: Lemma[];
  patterns: Pattern[];
}

/**
 * A review session of the faintest items, played like a lesson. The session is
 * built once, from the first snapshot: answers update vitality, but the
 * session in progress does not change under the learner.
 */
export default function Review({ locale, letters, lemmas, patterns }: Props) {
  const m = messages(locale);
  const t = m.review;
  const link = (p: string) => localePath(locale, p);
  const { snapshot } = useLearner();
  const [session, setSession] = useState<Lesson | null>(null);
  const [met, setMet] = useState(0);

  useEffect(() => {
    if (!snapshot || session) return;
    setMet(snapshot.items.size);
    const keys = pickForReview(snapshot.items, snapshot.now);
    setSession(buildReviewSession(keys, { letters, lemmas, patterns }, t));
  }, [snapshot, session, letters, lemmas, patterns, t]);

  if (!session) return <p className="muted">{m.loading}</p>;

  if (!session.exercises.length) {
    return (
      <section className="lesson-end">
        <h1 className="end-title">{met ? t.nothingTitle : t.title}</h1>
        <p className="muted">{met ? t.nothing : t.empty}</p>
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
  return <LessonPlayer locale={locale} lesson={session} data={data} review />;
}
