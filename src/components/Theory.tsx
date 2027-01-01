import { useRef } from 'react';
import type { Pattern, Theory } from '../lib/content/schemas.ts';
import { transliterate } from '../lib/greek/transliterate.ts';
import { PatternTable } from './PatternTable.tsx';

/** An example's Greek, with the part it is about highlighted. */
function Marked({ greek, mark }: { greek: string; mark?: string | undefined }) {
  const at = mark ? greek.indexOf(mark) : -1;
  if (!mark || at < 0) return greek;
  return (
    <>
      {greek.slice(0, at)}
      <mark>{mark}</mark>
      {greek.slice(at + mark.length)}
    </>
  );
}

/** The longer explanation of a pattern, closed until the learner opens it. */
export function TheoryDetails({
  theory,
  label,
  open = false,
}: {
  theory: Theory | undefined;
  label: string;
  open?: boolean;
}) {
  if (!theory) return null;
  return (
    <details className="theory" open={open}>
      <summary>{label}</summary>
      {theory.sections.map((s) => (
        <section key={s.title}>
          <h4>{s.title}</h4>
          <p>{s.text}</p>
          <ul>
            {s.examples.map((e) => (
              <li key={e.greek}>
                <span lang="grc" className="greek">
                  <Marked greek={e.greek} mark={e.mark} />
                </span>
                <span lang="grc-Latn" className="translit">
                  {transliterate(e.greek)}
                </span>
                <span>{e.translation}</span>
                {e.note && <span className="small">{e.note}</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </details>
  );
}

/** During an exercise: opens the theory it needs over it, without leaving it. */
export function TheoryButton({
  patterns,
  theory,
  t,
}: {
  patterns: Pattern[];
  theory: Record<string, Theory>;
  t: { theory: string; theoryMore: string; theoryClose: string };
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  return (
    <>
      <button
        type="button"
        className="theory-open"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        {t.theory}
      </button>
      <dialog
        ref={dialog}
        className="theory-dialog"
        aria-label={t.theory}
        // A click on the backdrop lands on the dialog itself, not on its content.
        onClick={(e) => e.target === e.currentTarget && close()}
      >
        <div className="theory-body">
          {patterns.map((p, i) => (
            <PatternTable key={p.id} pattern={p}>
              <TheoryDetails theory={theory[p.id]} label={t.theoryMore} open={i === 0} />
            </PatternTable>
          ))}
        </div>
        <div className="theory-foot">
          <button type="button" className="primary block" onClick={close}>
            {t.theoryClose}
          </button>
        </div>
      </dialog>
    </>
  );
}
