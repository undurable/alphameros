import type { ReactNode } from 'react';
import type { Pattern } from '../lib/content/schemas.ts';

/** A grammar pattern: its title, a short explanation and the table of forms; then its theory, if any. */
export function PatternTable({ pattern, children }: { pattern: Pattern; children?: ReactNode }) {
  const { columns, rows } = pattern.table;
  return (
    <section className="pattern" aria-labelledby={`pattern-${pattern.id}`}>
      <h3 id={`pattern-${pattern.id}`}>{pattern.title}</h3>
      <p className="pattern-explanation">{pattern.explanation}</p>
      <table className="pattern-table">
        <thead>
          <tr>
            <td />
            {columns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              {row.forms.map((f, i) => (
                <td key={i} lang="grc" className="greek">
                  {f}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {children}
    </section>
  );
}
