import { useState } from 'react';

interface Props {
  /** The transliteration. */
  text: string;
  /** Show it unasked (the learner still needs it). */
  shown: boolean;
  /** Accessible label of the reveal button, e.g. "Show transliteration". */
  label: string;
}

/**
 * A transliteration that recedes once the letters are known: shown while the
 * learner needs it, otherwise a small lacuna that reveals it on request.
 */
export function TranslitReveal({ text, shown, label }: Props) {
  const [revealed, setRevealed] = useState(false);
  if (shown || revealed) {
    return (
      <span lang="grc-Latn" className="translit">
        {text}
      </span>
    );
  }
  return (
    <button
      type="button"
      className="translit-reveal"
      aria-label={label}
      data-testid="translit-reveal"
      onClick={() => setRevealed(true)}
    >
      <span aria-hidden="true">[ · · · ]</span>
    </button>
  );
}
