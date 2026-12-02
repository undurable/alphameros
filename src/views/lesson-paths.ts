import { siteContent } from '../lib/content/site.ts';
import type { Locale } from '../lib/i18n/locales.ts';

/** getStaticPaths for the lesson pages: one page per lesson, in the given language. */
export function lessonPaths(locale: Locale) {
  const { lessons } = siteContent(locale);
  return lessons.map((lesson, i) => {
    const nextLesson = lessons[i + 1];
    return {
      params: { lesson: lesson.id },
      props: { locale, lesson, next: nextLesson && { id: nextLesson.id, title: nextLesson.title } },
    };
  });
}
