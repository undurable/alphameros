import { useMemo } from 'react';
import type { ItemLike } from '../../lib/content/view.ts';
import { localePath, type Locale } from '../../lib/i18n/locales.ts';
import { messages } from '../../lib/i18n/messages.ts';
import type { Oracle } from '../../lib/oracle/schemas.ts';
import { openStep, oracleSteps } from '../../lib/oracle/steps.ts';
import type { OracleLesson } from './Oracle.tsx';

interface Props {
  locale: Locale;
  oracle: Oracle;
  lessons: OracleLesson[];
  items: ReadonlyMap<string, ItemLike>;
}

/** "The oracle has sent you a tablet": shown after a review when a step is ready to play. */
export function OracleCallout({ locale, oracle, lessons, items }: Props) {
  const t = messages(locale).oracle;
  const steps = useMemo(() => oracleSteps(oracle), [oracle]);
  const step = openStep(steps, lessons, items);
  if (!step) return null;
  return (
    <div className="callout oracle-callout" data-testid="oracle-callout">
      <p>
        <strong>{step.kind === 'tablet' ? t.callout : t.calloutFinale}</strong>
      </p>
      <p className="small">
        {t.act(step.act.number, step.act.title)}
        {step.kind === 'tablet' && ` · ${step.tablet.title}`}
      </p>
      <a className="button primary block" href={`${localePath(locale, '/oracle/')}#play`}>
        {t.calloutButton}
      </a>
    </div>
  );
}
