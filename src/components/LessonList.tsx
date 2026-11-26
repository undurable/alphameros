import { lessonProgress } from '../lib/content/view.ts';
import { useLearner } from './learner.ts';

export interface LessonSummary {
  id: string;
  order: number;
  title: string;
  objectives: string[];
  letterIds: string[];
  lemmaIds: string[];
}

export default function LessonList({ lessons }: { lessons: LessonSummary[] }) {
  const { snapshot } = useLearner();
  const items = snapshot?.items ?? new Map();
  const progress = lessons.map((l) => lessonProgress(l, items));
  const nextIndex = progress.findIndex((p) => p < 1);

  return (
    <>
      {snapshot && !snapshot.user && progress.some((p) => p > 0) && (
        <div className="callout">
          <p>
            You are learning as a guest: progress is kept only in this browser.{' '}
            <a href="/account/">Create an account</a> to keep it.
          </p>
        </div>
      )}
      <ol className="lessons">
        {lessons.map((l, i) => {
          const p = progress[i] ?? 0;
          return (
            <li key={l.id} className={i === nextIndex ? 'next' : ''}>
              <a href={`/learn/${l.id}/`}>
                <span className="lesson-title">
                  {l.order}. {l.title}
                </span>
                <span className="lesson-objectives">{l.objectives.join(' · ')}</span>
                <span className="lesson-status">
                  {p === 0
                    ? i === nextIndex
                      ? 'Start here'
                      : 'Not started'
                    : p < 1
                      ? `${Math.round(p * 100)}% seen`
                      : 'Done'}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </>
  );
}
