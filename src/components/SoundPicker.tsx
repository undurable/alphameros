import { useEffect, useState } from 'react';
import type { Locale } from '../lib/i18n/locales.ts';
import { messages } from '../lib/i18n/messages.ts';
import { getSoundEnabled, playCorrect, setSoundEnabled } from '../lib/sound.ts';
import { Icon } from './Icon.tsx';

/** Answer sounds on/off, as a two-option radio group. */
export function SoundPicker({ locale }: { locale: Locale }) {
  const t = messages(locale).sound;
  const [on, setOn] = useState(true);
  useEffect(() => setOn(getSoundEnabled()), []);

  function choose(value: boolean) {
    setSoundEnabled(value);
    setOn(value);
    if (value) playCorrect();
  }

  return (
    <section aria-labelledby="sound">
      <h2 id="sound">{t.title}</h2>
      <div
        className="segmented"
        role="radiogroup"
        aria-labelledby="sound"
        style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}
        onKeyDown={(e) => {
          if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
          e.preventDefault();
          choose(!on);
          e.currentTarget.querySelectorAll('button')[on ? 1 : 0]?.focus();
        }}
      >
        {[true, false].map((value) => (
          <button
            key={String(value)}
            type="button"
            role="radio"
            aria-checked={on === value}
            tabIndex={on === value ? 0 : -1}
            onClick={() => choose(value)}
          >
            {value ? t.on : t.off}
          </button>
        ))}
      </div>
      <p className="small" style={{ marginTop: '0.5rem' }}>
        {t.hint}
      </p>
    </section>
  );
}

/**
 * Mute button for the lesson bar. A toggle with a fixed label: pressed means
 * muted. Shares the stored choice with the picker in Account.
 */
export function SoundToggle({ label }: { label: string }) {
  const [on, setOn] = useState(true);
  useEffect(() => setOn(getSoundEnabled()), []);
  return (
    <button
      type="button"
      className="icon-link"
      aria-label={label}
      aria-pressed={!on}
      onClick={() => {
        setSoundEnabled(!on);
        setOn(!on);
        if (!on) playCorrect();
      }}
    >
      <Icon name={on ? 'sound' : 'muted'} />
    </button>
  );
}
