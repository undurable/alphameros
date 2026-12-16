import { useState } from 'react';
import type { Messages } from '../../lib/i18n/messages.ts';
import { ALPHABET } from '../../lib/oracle/ciphers.ts';
import { checkShift, readWheel, shiftTablet } from '../../lib/oracle/puzzles.ts';
import type { Puzzle } from '../../lib/oracle/schemas.ts';
import { playWrong } from '../../lib/sound.ts';

interface Props {
  puzzle: Extract<Puzzle, { type: 'shift' }>;
  t: Messages['oracle'];
  onSolved: () => void;
}

/**
 * The cipher wheel: every letter was moved along the alphabet. The learner
 * turns it back one letter at a time and says when the tablet reads as Greek.
 * The strip under the tablet shows the alphabet and where each letter goes,
 * so the order of the alphabet is part of the game.
 */
export function ShiftPuzzle({ puzzle, t, onSolved }: Props) {
  const { plain, cipher } = shiftTablet(puzzle);
  const [turn, setTurn] = useState(0);
  const [wrong, setWrong] = useState(false);
  const [clue, setClue] = useState(false);
  const reading = readWheel(cipher, turn);
  const move = (by: number) => {
    setTurn((n) => (n + by + 24) % 24);
    setWrong(false);
  };

  return (
    <div className="oracle-puzzle">
      <p className="sheet tablet" lang="grc" aria-live="polite">
        {reading}
      </p>
      <div className="wheel-controls">
        <button type="button" aria-label={t.shift.back} onClick={() => move(1)}>
          <span aria-hidden="true">◀</span>
        </button>
        <span className="small">{t.shift.turned(turn)}</span>
        <button type="button" aria-label={t.shift.forward} onClick={() => move(-1)}>
          <span aria-hidden="true">▶</span>
        </button>
      </div>
      <div className="wheel-strip" role="img" aria-label={t.shift.wheel}>
        <div lang="grc">
          {ALPHABET.map((l) => (
            <span key={l}>{l}</span>
          ))}
        </div>
        <div lang="grc">
          {ALPHABET.map((l) => (
            <span key={l}>{readWheel(l, turn)}</span>
          ))}
        </div>
      </div>
      {clue && <p className="oracle-clues">{t.shift.hint(Array.from(plain)[0] ?? '')}</p>}
      <p className="status-line" role="status">
        {wrong ? t.notYet : ''}
      </p>
      <div className="actions">
        <button
          type="button"
          className="primary"
          onClick={() => {
            if (checkShift(puzzle, turn)) onSolved();
            else {
              setWrong(true);
              playWrong();
            }
          }}
        >
          {t.shift.read}
        </button>
        {!clue && (
          <button type="button" onClick={() => setClue(true)}>
            {t.hint}
          </button>
        )}
      </div>
    </div>
  );
}
