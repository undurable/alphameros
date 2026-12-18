import { resumeLesson, reviewFirst } from '../lib/content/view.ts';
import { localePath, type Locale } from '../lib/i18n/locales.ts';
import { messages } from '../lib/i18n/messages.ts';
import { useSnapshot } from './learner.ts';

export interface HomeLesson {
  id: string;
  order: number;
  title: string;
  letterIds: string[];
  lemmaIds: string[];
  patternIds: string[];
}

/**
 * The home page call to action. Server render and first client render show
 * "start with the alphabet"; once the learner's progress loads, a returning
 * learner gets a "resume" button instead.
 */
export default function HomeActions({
  locale,
  lessons,
}: {
  locale: Locale;
  lessons: HomeLesson[];
}) {
  const t = messages(locale).home;
  const link = (p: string) => localePath(locale, p);
  const snapshot = useSnapshot();
  const resume = snapshot ? resumeLesson(lessons, snapshot.items) : null;
  // Going on with a lesson: a fading one is suggested first, as a second button.
  const first =
    snapshot && resume && resume !== 'done'
      ? reviewFirst(lessons, snapshot.items, snapshot.now)
      : null;

  let text = t.start;
  let primary = { href: link('/learn/alphabet/'), label: t.startAlphabet };
  if (resume === 'done') {
    text = t.allDone;
    primary = { href: link('/words/'), label: t.reviewWords };
  } else if (resume) {
    text = t.welcomeBack;
    primary = { href: link(`/learn/${resume.id}/`), label: t.resume(resume.order, resume.title) };
  }

  return (
    <>
      <p>{text}</p>
      <p className="actions">
        <a className="button primary" href={primary.href}>
          {primary.label}
        </a>
        {first && (
          <a className="button" href={link(`/review/?lesson=${first.id}`)}>
            {t.reviewFirst(first.title)}
          </a>
        )}
        <a className="button" href={link('/learn/')}>
          {t.allLessons}
        </a>
      </p>
    </>
  );
}
