import { vitalityAt } from '../lib/decay/model.ts';
import type { Lemma, Letter } from '../lib/content/schemas.ts';
import { useLearner } from './learner.ts';
import { Greek } from './Greek.tsx';

interface Props {
  letters: Letter[];
  lemmas: Lemma[];
}

function Vitality({ value }: { value: number }) {
  const pct = Math.round(value * 100);
  return (
    <span className="vitality">
      <meter min={0} max={100} low={30} high={70} optimum={100} value={pct} aria-hidden="true" />
      <span>{pct}%</span>
    </span>
  );
}

export default function WordList({ letters, lemmas }: Props) {
  const { snapshot } = useLearner();
  if (!snapshot) return <p>Loading…</p>;
  const { items, now } = snapshot;

  const rows = [
    ...letters.map((l) => ({
      key: `letter:${l.id}`,
      greek: `${l.upper} ${l.lower}`,
      meaning: l.name.translit,
      kind: 'Letter',
    })),
    ...lemmas.map((w) => ({
      key: `lemma:${w.id}`,
      greek: w.greek,
      meaning: w.gloss,
      kind: 'Word',
    })),
  ]
    .map((r) => ({ ...r, state: items.get(r.key) }))
    .filter((r) => r.state)
    .map((r) => ({ ...r, vitality: vitalityAt(r.state, now) }))
    .sort((a, b) => a.vitality - b.vitality);

  if (!rows.length) {
    return (
      <p>
        No words yet. <a href="/learn/">Start the first lesson</a>.
      </p>
    );
  }

  return (
    <table className="words">
      <caption>
        {rows.length} items, faintest first. Vitality is how alive each one is in your memory now.
      </caption>
      <thead>
        <tr>
          <th scope="col">Greek</th>
          <th scope="col">Meaning</th>
          <th scope="col">Vitality</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key} data-key={r.key}>
            <td>
              <Greek text={r.greek} />
            </td>
            <td>
              {r.meaning} <span className="kind">({r.kind.toLowerCase()})</span>
            </td>
            <td>
              <Vitality value={r.vitality} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
