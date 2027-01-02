import type { PlacedFind } from '../../lib/finds/content.ts';
import type { Locale } from '../../lib/i18n/locales.ts';
import { messages } from '../../lib/i18n/messages.ts';
import { useLearner } from '../learner.ts';
import { FindPanel } from './FindPanel.tsx';

/** "Your finds": every find, as much of it as the learner still remembers. */
export default function Finds({ locale, finds }: { locale: Locale; finds: PlacedFind[] }) {
  const { snapshot } = useLearner();
  if (!snapshot) return <p className="muted">{messages(locale).loading}</p>;
  return finds.map((find) => (
    <FindPanel
      key={find.id}
      locale={locale}
      find={find}
      items={snapshot.items}
      now={snapshot.now}
    />
  ));
}
