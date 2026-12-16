import { useEffect, useMemo, useState } from 'react';
import type { Messages } from '../../lib/i18n/messages.ts';
import { ALPHABET, isCipherLetter, toEpigraphic } from '../../lib/oracle/ciphers.ts';
import { checkCryptogram, cipherLetters, cryptogramTablet } from '../../lib/oracle/puzzles.ts';
import type { Puzzle } from '../../lib/oracle/schemas.ts';
import { playCorrect, playWrong } from '../../lib/sound.ts';

interface Props {
  /** The step id: it fixes the cipher. */
  id: string;
  puzzle: Extract<Puzzle, { type: 'cryptogram' }>;
  t: Messages['oracle'];
  onSolved: () => void;
}

/**
 * A known sentence, each letter replaced by another. The learner picks a
 * cipher letter on the tablet, then the Greek letter it stands for: the
 * choice fills every place that letter occurs. A Greek keyboard works too.
 */
export function CryptogramPuzzle({ id, puzzle, t, onSolved }: Props) {
  const { cipher, solution, given } = useMemo(() => cryptogramTablet(id, puzzle), [id, puzzle]);
  const letters = useMemo(() => cipherLetters(cipher), [cipher]);
  const [guesses, setGuesses] = useState<Map<string, string>>(() => new Map(given));
  const [selected, setSelected] = useState<string | null>(
    () => letters.find((c) => !given.has(c)) ?? null,
  );
  const complete = letters.every((c) => guesses.has(c));
  const solved = complete && checkCryptogram(solution, guesses);

  useEffect(() => {
    if (!complete) return;
    if (solved) playCorrect();
    else playWrong();
  }, [complete, solved]);

  /** Give cipher letter `c` the plain letter `p` (or clear it); a letter stands for one cipher letter only. */
  function assign(c: string, p: string | null) {
    if (given.has(c)) return;
    setGuesses((g) => {
      const next = new Map(g);
      for (const [k, v] of next) if (v === p && !given.has(k)) next.delete(k);
      if (p) next.set(c, p);
      else next.delete(c);
      return next;
    });
    // Move on to the next letter still to find.
    if (p) {
      const i = letters.indexOf(c);
      const rest = [...letters.slice(i + 1), ...letters.slice(0, i)];
      setSelected(rest.find((x) => !given.has(x) && !guesses.has(x)) ?? c);
    }
  }

  // On a Greek keyboard, typing a letter fills the selected one; Backspace clears it.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!selected || solved || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Backspace' || e.key === 'Delete') {
        assign(selected, null);
        e.preventDefault();
        return;
      }
      const letter = toEpigraphic(e.key);
      if (letter.length === 1 && isCipherLetter(letter)) {
        assign(selected, letter);
        e.preventDefault();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const used = new Set(guesses.values());
  return (
    <div className="oracle-puzzle">
      <div className="sheet tablet cryptogram" role="group" aria-label={t.cryptogram.tablet}>
        {cipher.split(' ').map((word, w) => (
          <span key={w} className="crypto-word">
            {Array.from(word).map((c, i) => {
              const guess = guesses.get(c) ?? null;
              const isGiven = given.has(c);
              return (
                <button
                  key={i}
                  type="button"
                  className={`crypto-cell${selected === c ? ' selected' : ''}${isGiven ? ' given' : ''}`}
                  aria-label={
                    isGiven ? t.cryptogram.given(c, guess ?? '') : t.cryptogram.cell(c, guess)
                  }
                  aria-pressed={selected === c}
                  disabled={solved}
                  onClick={() => !isGiven && setSelected(c)}
                >
                  <span className="crypto-guess" lang="grc" aria-hidden="true">
                    {guess ?? ' '}
                  </span>
                  <span className="crypto-cipher" lang="grc" aria-hidden="true">
                    {c}
                  </span>
                </button>
              );
            })}
          </span>
        ))}
      </div>
      <p className="small" aria-live="polite">
        {solved ? '' : selected ? t.cryptogram.pick(selected) : t.cryptogram.choose}
      </p>
      <div className="greek-keys" role="group" aria-label={t.cryptogram.keyboard}>
        {ALPHABET.map((l) => (
          <button
            key={l}
            type="button"
            lang="grc"
            className={used.has(l) ? 'used' : ''}
            disabled={!selected || solved}
            onClick={() => selected && assign(selected, l)}
          >
            {l}
          </button>
        ))}
      </div>
      <p className="status-line" role="status">
        {complete && !solved ? t.notYet : ''}
      </p>
      <div className="actions">
        {solved ? (
          <button type="button" className="primary" autoFocus onClick={onSolved}>
            {t.continue}
          </button>
        ) : (
          <>
            <button
              type="button"
              disabled={!selected || !guesses.has(selected) || given.has(selected)}
              onClick={() => selected && assign(selected, null)}
            >
              {t.cryptogram.clear}
            </button>
            <button
              type="button"
              onClick={() => {
                // Reveal the selected letter if it is wrong or empty, otherwise the first one that is.
                const target = [selected, ...letters].find(
                  (c): c is string => !!c && guesses.get(c) !== solution.get(c),
                );
                if (target) assign(target, solution.get(target) ?? null);
              }}
            >
              {t.cryptogram.hint}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
