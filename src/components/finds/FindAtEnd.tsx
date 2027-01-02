import type { PlacedFind } from '../../lib/finds/content.ts';
import { findLevels, findState } from '../../lib/finds/state.ts';
import type { Snapshot } from '../../lib/sync/client.ts';
import { localePath, type Locale } from '../../lib/i18n/locales.ts';
import { messages } from '../../lib/i18n/messages.ts';
import { FindPanel } from './FindPanel.tsx';

interface Props {
  locale: Locale;
  finds: PlacedFind[];
  /** The learner's memory when the lesson or review began, and now. */
  before: Snapshot | null;
  snapshot: Snapshot;
}

/** At the end of a lesson or a review: what its words brought back. */
export function FindAtEnd({ locale, finds, before, snapshot }: Props) {
  const t = messages(locale).finds;
  return finds.map((find) => {
    const was = findState(find, before?.items ?? new Map(), before?.now ?? snapshot.now);
    const is = findState(find, snapshot.items, snapshot.now);
    if (!is.found) return null;
    return (
      <div key={find.id} className="find-end" data-testid="find-end">
        <h3>
          {is.found > was.found
            ? t.found(is.found - was.found)
            : is.vitality > was.vitality
              ? t.restored
              : t.held}
        </h3>
        <FindPanel
          locale={locale}
          find={find}
          items={snapshot.items}
          now={snapshot.now}
          from={findLevels(was)}
        />
        <p className="small">
          <a href={localePath(locale, '/finds/')}>{t.title}</a>
        </p>
      </div>
    );
  });
}
