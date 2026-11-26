import { transliterate } from '../lib/greek/transliterate.ts';

interface Props {
  text: string;
  /** Show the Latin transliteration under the Greek. */
  translit?: boolean;
  size?: 'normal' | 'large';
}

/** Greek text, marked up for language and optionally with its transliteration. */
export function Greek({ text, translit = true, size = 'normal' }: Props) {
  return (
    <span className={`greek-block greek-${size}`}>
      <span lang="grc" className="greek">
        {text}
      </span>
      {translit && (
        <span lang="grc-Latn" className="translit">
          {transliterate(text)}
        </span>
      )}
    </span>
  );
}
