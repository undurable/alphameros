import { transliterate } from '../lib/greek/transliterate.ts';

interface Props {
  text: string;
  /** Show the Latin transliteration under the Greek. */
  translit?: boolean;
  /**
   * While the transliteration is hidden, keep its line as a lacuna, so
   * revealing it does not move the page.
   */
  lacuna?: boolean;
  size?: 'normal' | 'large';
}

/** Greek text, marked up for language and optionally with its transliteration. */
export function Greek({ text, translit = true, lacuna = false, size = 'normal' }: Props) {
  return (
    <span className={`greek-block greek-${size}`}>
      <span lang="grc" className="greek">
        {text}
      </span>
      {translit ? (
        <span lang="grc-Latn" className="translit">
          {transliterate(text)}
        </span>
      ) : (
        lacuna && (
          <span className="translit lacuna" aria-hidden="true">
            [ · · · · · ]
          </span>
        )
      )}
    </span>
  );
}

/** Round "abc" button: the learner asks to see the transliteration. */
export function TranslitToggle({
  shown,
  label,
  onToggle,
}: {
  shown: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className="help"
      aria-label={label}
      aria-pressed={shown}
      data-testid="translit-toggle"
      onClick={onToggle}
    >
      <span className="help-abc" aria-hidden="true">
        abc
      </span>
    </button>
  );
}
