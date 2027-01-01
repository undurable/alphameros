import { practiceAsLesson } from '../lib/content/view.ts';
import { siteContent } from '../lib/content/site.ts';
import type { Locale } from '../lib/i18n/locales.ts';

const link = (l: { id: string; title: string } | undefined) => l && { id: l.id, title: l.title };

/** getStaticPaths for the lesson pages: one page per lesson and per practice, in the given language. */
export function lessonPaths(locale: Locale) {
  const { lessons, practices } = siteContent(locale);
  const lessonPages = lessons.map((lesson, i) => ({
    params: { lesson: lesson.id },
    props: {
      locale,
      lesson,
      next: link(lessons[i + 1]),
      practices: practices
        .filter((p) => p.after === lesson.id)
        .map(({ id, title }) => ({ id, title })),
    },
  }));
  const practicePages = practices.flatMap((practice) => {
    const i = lessons.findIndex((l) => l.id === practice.after);
    const after = lessons[i];
    if (!after) return [];
    return [
      {
        params: { lesson: practice.id },
        props: {
          locale,
          lesson: practiceAsLesson(practice, after),
          next: link(lessons[i + 1]),
          practice: true,
        },
      },
    ];
  });
  return [...lessonPages, ...practicePages];
}
