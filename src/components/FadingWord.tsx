import { useState } from 'react';
import { fadeWord } from '../lib/decay/fade.ts';

interface Props {
  /** Item key (e.g. "lemma:logos"): fixes the order in which letters fade. */
  id: string;
  text: string;
  vitality: number;
  /** Accessible hint for how to reveal the word (e.g. "touch and hold to read it"). */
  hint: string;
}

/**
 * A Greek word drawn as faded as its vitality (design canvas, "Fading, by
 * vitality"). Touch and hold, or press Enter, to read it whole. Screen
 * readers always get the whole word.
 */
export function FadingWord({ id, text, vitality, hint }: Props) {
  const [revealed, setRevealed] = useState(false);
  const { stage, glyphs } = fadeWord(id, text, vitality);
  if (stage === 'whole') {
    return (
      <span lang="grc" className="greek">
        {text}
      </span>
    );
  }
  return (
    <button
      type="button"
      className={`fading-word fade-${stage}${revealed ? ' revealed' : ''}`}
      aria-label={`${text}, ${hint}`}
      aria-pressed={revealed}
      onPointerDown={() => setRevealed(true)}
      onPointerUp={() => setRevealed(false)}
      onPointerLeave={() => setRevealed(false)}
      onPointerCancel={() => setRevealed(false)}
      // Keyboard (and assistive tech) clicks have detail 0: toggle instead of hold.
      onClick={(e) => e.detail === 0 && setRevealed((r) => !r)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span lang="grc" className="greek" aria-hidden="true">
        {revealed
          ? text
          : glyphs.map((g, i) => (
              <span key={i} className={`glyph-${g.state}`}>
                {g.state === 'lost' ? '·' : g.ch}
              </span>
            ))}
      </span>
    </button>
  );
}
