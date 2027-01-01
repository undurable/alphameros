import { useMemo } from 'react';
import type { ItemLike } from '../../lib/content/view.ts';
import { localePath, type Locale } from '../../lib/i18n/locales.ts';
import { messages } from '../../lib/i18n/messages.ts';
import { chaptersInOrder, openChapter } from '../../lib/oracle/chapters.ts';
import type { Oracle } from '../../lib/oracle/schemas.ts';
import type { OracleLesson } from './Oracle.tsx';

interface Props {
  locale: Locale;
  oracle: Oracle;
  lessons: OracleLesson[];
  items: ReadonlyMap<string, ItemLike>;
}

/** "The oracle's story goes on": shown after a review when a chapter is ready to read. */
export function OracleCallout({ locale, oracle, lessons, items }: Props) {
  const t = messages(locale).oracle;
  const chapters = useMemo(() => chaptersInOrder(oracle), [oracle]);
  const chapter = openChapter(chapters, lessons, items);
  if (!chapter) return null;
  return (
    <div className="callout oracle-callout" data-testid="oracle-callout">
      <p>
        <strong>{t.callout}</strong>
      </p>
      <p className="small">{t.chapter(chapter.number, chapter.title)}</p>
      <a className="button primary block" href={`${localePath(locale, '/oracle/')}#play`}>
        {t.calloutButton}
      </a>
    </div>
  );
}
