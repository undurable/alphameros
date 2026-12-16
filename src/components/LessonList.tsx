import { lessonItemKeys, lessonProgress } from '../lib/content/view.ts';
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

export default function LessonList({
  locale,
  lessons,
}: {
  locale: Locale;
  lessons: LessonSummary[];
}) {
  const t = messages(locale).lessonList;
  const link = (p: string) => localePath(locale, p);
  const snapshot = useSnapshot();
  const items = snapshot?.items ?? new Map();
  const now = snapshot?.now ?? 0;
  const progress = lessons.map((l) => lessonProgress(l, items));
  const nextIndex = progress.findIndex((p) => p < 1);
  const fading = [...items.entries()].filter(
    ([k, i]) => isTaughtKey(k) && vitalityAt(i, now) < FADING,
  ).length;

  function status(l: LessonSummary, p: number): { sub: string; tag: string; done: boolean } {
    const keys = lessonItemKeys(l);
    if (p >= 1) {
      const alive = keys.reduce((sum, k) => sum + vitalityAt(items.get(k), now), 0) / keys.length;
      const noun = l.letterIds.length ? t.letters : t.words;
      return {
        // Patterns count towards progress and vitality, not in the number of words.
        sub: `${l.letterIds.length + l.lemmaIds.length} ${noun} · ${t.alive(Math.round(alive * 100))}`,
        tag: t.done,
        done: true,
      };
    }
    if (p > 0) {
      const seen = Math.round(p * keys.length);
      return { sub: t.seen(seen, keys.length), tag: `${Math.round(p * 100)}%`, done: false };
    }
    return { sub: l.objectives[0] ?? '', tag: '', done: false };
  }

  return (
    <>
      {snapshot && fading > 0 && (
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
          const s = status(l, p);
          const cls = i === nextIndex ? 'next' : p === 0 ? 'todo' : '';
          return (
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
                <span className={`lesson-tag ${s.done ? 'done' : ''}`}>
                  {s.tag || (i === nextIndex ? t.start : '')}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </>
  );
}
