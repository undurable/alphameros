import { useState } from 'react';
import type { Lemma, Letter } from '../lib/content/schemas.ts';
import { vitalityAt } from '../lib/decay/model.ts';
import { useLearner } from './learner.ts';

interface Props {
  letters: Letter[];
  lemmas: Lemma[];
}

type Filter = 'all' | 'fading' | 'letters' | 'words';
const FADING = 0.6;

function level(v: number): string {
  return v >= FADING ? 'v-high' : v >= 0.2 ? 'v-mid' : 'v-low';
}

export default function WordList({ letters, lemmas }: Props) {
  const { snapshot } = useLearner();
  const [filter, setFilter] = useState<Filter>('all');
  if (!snapshot) return <p className="muted">Loading…</p>;
  const { items, now } = snapshot;

  const all = [
    ...letters.map((l) => ({
      key: `letter:${l.id}`,
      kind: 'letters' as const,
      greek: `${l.upper} ${l.lower}`,
      gloss: `letter · ${l.name.translit}`,
    })),
    ...lemmas.map((w) => ({
      key: `lemma:${w.id}`,
      kind: 'words' as const,
      greek: w.greek,
      gloss: `${w.gloss} · ${w.translit}`,
    })),
  ]
    .filter((r) => items.has(r.key))
    .map((r) => ({ ...r, vitality: vitalityAt(items.get(r.key), now) }))
    .sort((a, b) => a.vitality - b.vitality);

  if (!all.length) {
    return (
      <p>
        No words yet. <a href="/learn/">Start the first lesson</a>.
      </p>
    );
  }

  const counts = {
    all: all.length,
    fading: all.filter((r) => r.vitality < FADING).length,
    letters: all.filter((r) => r.kind === 'letters').length,
    words: all.filter((r) => r.kind === 'words').length,
  };
  const shown = all.filter((r) =>
    filter === 'all' ? true : filter === 'fading' ? r.vitality < FADING : r.kind === filter,
  );
  const labels: Record<Filter, string> = {
    all: 'All',
    fading: 'Fading',
    letters: 'Letters',
    words: 'Words',
  };

  return (
    <>
      <div className="chips" role="group" aria-label="Filter">
        {(Object.keys(labels) as Filter[]).map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {labels[f]} · {counts[f]}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="muted">Nothing here: everything is alive.</p>
      ) : (
        <ul className="words" aria-label="Your words, faintest first">
          {shown.map((r) => {
            const pct = Math.round(r.vitality * 100);
            return (
              <li key={r.key} data-key={r.key}>
                <span className="word-main">
                  <span lang="grc" className="greek">
                    {r.greek}
                  </span>
                  <span className="gloss">{r.gloss}</span>
                </span>
                <span className={`vitality ${level(r.vitality)}`}>
                  <span className="pct">
                    {pct}%<span className="visually-hidden"> alive</span>
                  </span>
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
