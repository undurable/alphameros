import { useState } from 'react';
import type { Messages } from '../../lib/i18n/messages.ts';
import { transliterate } from '../../lib/greek/transliterate.ts';
import { checkTranscribe, transcribeTablet } from '../../lib/oracle/puzzles.ts';
import type { Puzzle } from '../../lib/oracle/schemas.ts';
import { playWrong } from '../../lib/sound.ts';

interface Props {
  puzzle: Extract<Puzzle, { type: 'transcribe' }>;
  t: Messages['oracle'];
  onSolved: () => void;
}

/** A message in the learner's language, written in Greek letters: type it back. */
export function TranscribePuzzle({ puzzle, t, onSolved }: Props) {
  const tablet = transcribeTablet(puzzle);
  const words = tablet.split(' ');
  const [typed, setTyped] = useState('');
  const [wrong, setWrong] = useState(false);
  /** Clues asked for: the reading of the first n words. */
  const [clues, setClues] = useState(0);

  return (
    <form
      className="oracle-puzzle"
      onSubmit={(e) => {
        e.preventDefault();
        if (checkTranscribe(puzzle, typed)) onSolved();
        else {
          setWrong(true);
          playWrong();
        }
      }}
    >
      <p className="sheet tablet" lang="grc">
        {tablet}
      </p>
      {clues > 0 && (
        <ul className="oracle-clues">
          {words.slice(0, clues).map((w, i) => (
            <li key={i}>{t.transcribe.hint(w, transliterate(w.toLowerCase()))}</li>
          ))}
        </ul>
      )}
      <label htmlFor="oracle-transcribe">{t.transcribe.label}</label>
      <input
        id="oracle-transcribe"
        value={typed}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        onChange={(e) => {
          setTyped(e.target.value);
          setWrong(false);
        }}
      />
      <p className="status-line" role="status">
        {wrong ? t.notYet : ''}
      </p>
      <div className="actions">
        <button type="submit" className="primary" disabled={!typed.trim()}>
          {t.transcribe.check}
        </button>
        {clues < words.length && (
          <button type="button" onClick={() => setClues(clues + 1)}>
            {t.hint}
          </button>
        )}
      </div>
    </form>
  );
}
