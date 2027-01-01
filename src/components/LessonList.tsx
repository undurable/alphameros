import {
  lessonItemKeys,
  lessonProgress,
  lessonState,
  reviewFirst,
  type LessonState,
} from '../lib/content/view.ts';
import { vitalityAt } from '../lib/decay/model.ts';
import { localePath, type Locale } from '../lib/i18n/locales.ts';
import { messages } from '../lib/i18n/messages.ts';
import { FADING, isTaughtKey } from '../lib/srs/review.ts';
import { useSnapshot } from './learner.ts';

export interface LessonSummary {
  id: string;
  order: number;
  title: string;
  objectives: string[];
  letterIds: string[];
  lemmaIds: string[];
  patternIds: string[];
  /** A Greek letter that stands for the lesson. */
  glyph: string;
}

export interface PracticeSummary {
  id: string;
  /** The id of the lesson it comes after. */
  after: string;
  title: string;
}

export default function LessonList({
  locale,
  lessons,
  practices,
}: {
  locale: Locale;
  lessons: LessonSummary[];
  practices: PracticeSummary[];
}) {
  const t = messages(locale).lessonList;
  const link = (p: string) => localePath(locale, p);
  const snapshot = useSnapshot();
  const items = snapshot?.items ?? new Map();
  const now = snapshot?.now ?? 0;
  const progress = lessons.map((l) => lessonProgress(l, items));
  const states = lessons.map((l) => lessonState(l, items, now));
  const nextIndex = progress.findIndex((p) => p < 1);
  const next = lessons[nextIndex];
  const first = reviewFirst(lessons, items, now);
  const fading = [...items.entries()].filter(
    ([k, i]) => isTaughtKey(k) && vitalityAt(i, now) < FADING,
  ).length;
  const reviewHref = (l: LessonSummary) => link(`/review/?lesson=${l.id}`);

  function status(
    l: LessonSummary,
    p: number,
    state: LessonState,
  ): { sub: string; tag: string; tagClass: string } {
    if (state === 'todo') return { sub: l.objectives[0] ?? '', tag: '', tagClass: '' };
    const keys = lessonItemKeys(l);
    if (state === 'started') {
      const seen = Math.round(p * keys.length);
      return { sub: t.seen(seen, keys.length), tag: `${Math.round(p * 100)}%`, tagClass: '' };
    }
    const noun = l.letterIds.length ? t.letters : t.words;
    // Patterns count towards progress and vitality, not in the number of words.
    const sub = `${l.letterIds.length + l.lemmaIds.length} ${noun} · ${t.state[state]}`;
    if (state === 'consolidated') return { sub, tag: t.consolidated, tagClass: 'done' };
    if (state === 'vivid') return { sub, tag: t.done, tagClass: 'done' };
    return { sub, tag: t.fadingTag, tagClass: 'fading' };
  }

  return (
    <>
      {snapshot && first ? (
        <div className="sheet summary" data-testid="review-first">
          <div>
            <p>
              <strong>{t.reviewFirst(first.title)}</strong>
            </p>
            <p className="small">
              {t.reviewFirstHint}
              {next && (
                <>
                  {' '}
                  <a href={link(`/learn/${next.id}/`)}>{t.orContinue(next.order)}</a>.
                </>
              )}
            </p>
          </div>
          <a className="button primary" href={reviewHref(first)}>
            {t.reviewIt}
          </a>
        </div>
      ) : (
        snapshot &&
        fading > 0 && (
          <div className="sheet summary">
            <div>
              <p>
                <strong>{t.fading(fading)}</strong>
              </p>
              <p className="small">{t.fadingHint}</p>
            </div>
            <a className="button primary" href={link('/review/')}>
              {t.seeThem}
            </a>
          </div>
        )
      )}
      {snapshot && !snapshot.user && progress.some((p) => p > 0) && (
        <div className="callout">
          <p className="small">
            {t.guest} <a href={link('/account/')}>{t.createAccount}</a> {t.toKeepIt}
          </p>
        </div>
      )}
      <ol className="lessons">
        {lessons.map((l, i) => {
          const p = progress[i] ?? 0;
          const state = states[i] ?? 'todo';
          const s = status(l, p, state);
          const fadingNow = s.tagClass === 'fading';
          const cls = [i === nextIndex ? 'next' : '', `lesson-${state}`].join(' ').trim();
          const lessonItem = (
            <li key={l.id} className={cls}>
              <a href={link(`/learn/${l.id}/`)}>
                <span className="lesson-glyph" lang="grc" aria-hidden="true">
                  {l.glyph}
                </span>
                <span className="lesson-text">
                  <span className="lesson-title">
                    {l.order}. {l.title}
                  </span>
                  <span className="lesson-sub">{s.sub}</span>
                </span>
                {!fadingNow && (
                  <span className={`lesson-tag ${s.tagClass}`}>
                    {s.tag || (i === nextIndex ? t.start : '')}
                  </span>
                )}
              </a>
              {fadingNow && (
                <a
                  className="button lesson-review"
                  href={reviewHref(l)}
                  aria-label={t.reviewLesson(l.title)}
                >
                  {t.review}
                </a>
              )}
            </li>
          );
          return [
            lessonItem,
            ...practices
              .filter((x) => x.after === l.id)
              .map((x) => (
                <li key={x.id} className="practice">
                  <a href={link(`/learn/${x.id}/`)}>
                    <span className="lesson-text">
                      <span className="lesson-title">{x.title}</span>
                      <span className="lesson-sub">{t.practice}</span>
                    </span>
                  </a>
                </li>
              )),
          ];
        })}
      </ol>
    </>
  );
}
