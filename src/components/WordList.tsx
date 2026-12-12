import { useState } from 'react';
import type { Lemma, Letter, Pattern } from '../lib/content/schemas.ts';
import { patternSample } from '../lib/content/view.ts';
import { vitalityState, type VitalityState } from '../lib/decay/fade.ts';
import { fadesAt, vitalityAt } from '../lib/decay/model.ts';
import { localePath, type Locale } from '../lib/i18n/locales.ts';
import { messages } from '../lib/i18n/messages.ts';
import { relativeTime } from '../lib/i18n/time.ts';
import { FADING, SESSION_SIZE } from '../lib/srs/review.ts';
import { FadingWord } from './FadingWord.tsx';
import { TranslitReveal } from './TranslitReveal.tsx';
import { translitNeeded } from '../lib/content/scaffold.ts';
import { useLearner } from './learner.ts';

interface Props {
  locale: Locale;
  letters: Letter[];
  lemmas: Lemma[];
  patterns: Pattern[];
}

type Filter = 'all' | 'fading' | 'letters' | 'words' | 'patterns';

const LEVEL: Record<VitalityState, string> = {
  vivid: 'v-high',
  fading: 'v-mid',
  faint: 'v-low',
  'almost-gone': 'v-low',
};

export default function WordList({ locale, letters, lemmas, patterns }: Props) {
  const m = messages(locale);
  const t = m.wordList;
  const { snapshot } = useLearner();
  const [filter, setFilter] = useState<Filter>('all');
  if (!snapshot) return <p className="muted">{m.loading}</p>;
  const { items, now } = snapshot;
  const letterVitality = (id: string) => vitalityAt(items.get(`letter:${id}`), now);

  const all = [
    ...letters.map((l) => ({
      key: `letter:${l.id}`,
      kind: 'letters' as const,
      greek: `${l.upper} ${l.lower}`,
      gloss: `${t.letter} · ${l.name.translit}`,
      translit: null as string | null,
    })),
    ...lemmas.map((w) => ({
      key: `lemma:${w.id}`,
      kind: 'words' as const,
      greek: w.greek,
      gloss: w.gloss,
      translit: w.translit as string | null,
    })),
    ...patterns.map((p) => ({
      key: `pattern:${p.id}`,
      kind: 'patterns' as const,
      greek: patternSample(p),
      gloss: p.title,
      translit: null as string | null,
    })),
  ]
    .filter((r) => items.has(r.key))
    .map((r) => ({ ...r, vitality: vitalityAt(items.get(r.key), now) }))
    .sort((a, b) => a.vitality - b.vitality);

  if (!all.length) {
    return (
      <p>
        {t.empty} <a href={localePath(locale, '/learn/')}>{t.startFirst}</a>.
      </p>
    );
  }

  const counts = {
    all: all.length,
    fading: all.filter((r) => r.vitality < FADING).length,
    letters: all.filter((r) => r.kind === 'letters').length,
    words: all.filter((r) => r.kind === 'words').length,
    patterns: all.filter((r) => r.kind === 'patterns').length,
  };
  const shown = all.filter((r) =>
    filter === 'all' ? true : filter === 'fading' ? r.vitality < FADING : r.kind === filter,
  );
  const labels: Record<Filter, string> = t.filters;
  // Show the grammar filter only once a pattern has been met.
  const filters = (Object.keys(labels) as Filter[]).filter(
    (f) => f !== 'patterns' || counts.patterns > 0,
  );

  return (
    <>
      {counts.fading > 0 && (
        <div className="sheet summary" data-testid="review-cta">
          <div>
            <p>
              <strong>{m.lessonList.fading(counts.fading)}</strong>
            </p>
            <p className="small">{m.review.ctaText}</p>
          </div>
          <a className="button primary" href={localePath(locale, '/review/')}>
            {m.review.cta(Math.min(counts.fading, SESSION_SIZE))}
          </a>
        </div>
      )}
      <div className="chips" role="group" aria-label={t.filter}>
        {filters.map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {labels[f]} · {counts[f]}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="muted">{t.nothing}</p>
      ) : (
        <ul className="words" aria-label={t.list}>
          {shown.map((r) => {
            const pct = Math.round(r.vitality * 100);
            const state = vitalityState(r.vitality);
            const item = items.get(r.key);
            const when = item
              ? state === 'vivid'
                ? t.fadesIn(relativeTime(fadesAt(item, FADING) - now, locale))
                : t.reviewed(relativeTime(item.lastSeen - now, locale))
              : '';
            return (
              <li key={r.key} data-key={r.key}>
                <span className="word-main">
                  <FadingWord id={r.key} text={r.greek} vitality={r.vitality} hint={t.hold} />
                  <span className="gloss">
                    {r.gloss}
                    {r.translit && (
                      <>
                        {' · '}
                        <TranslitReveal
                          text={r.translit}
                          shown={translitNeeded(r.greek, letters, letterVitality)}
                          label={m.exercise.showTranslit}
                        />
                      </>
                    )}
                  </span>
                </span>
                <span className={`vitality ${LEVEL[state]}`}>
                  <span className="state">{t.states[state]}</span>
                  {when && <span className="when">{when}</span>}
                  <span className="bar" aria-hidden="true">
                    <span style={{ width: `${pct}%` }} />
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
