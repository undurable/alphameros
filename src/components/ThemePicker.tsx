import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { Locale } from '../lib/i18n/locales.ts';
import { messages } from '../lib/i18n/messages.ts';
import { getTheme, setTheme, THEMES, type Theme } from '../lib/theme.ts';

/** System / Light / Dark, as a radio group (arrow keys move the choice). */
export function ThemePicker({ locale }: { locale: Locale }) {
  const t = messages(locale).theme;
  const [theme, setState] = useState<Theme>('system');
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => setState(getTheme()), []);

  function choose(t: Theme) {
    setTheme(t);
    setState(t);
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0;
    if (!step) return;
    e.preventDefault();
    const next = THEMES[(THEMES.indexOf(theme) + step + THEMES.length) % THEMES.length] ?? 'system';
    choose(next);
    refs.current[THEMES.indexOf(next)]?.focus();
  }

  return (
    <section aria-labelledby="appearance">
      <h2 id="appearance">{t.title}</h2>
      <div
        className="segmented"
        role="radiogroup"
        aria-labelledby="appearance"
        onKeyDown={onKeyDown}
      >
        {THEMES.map((theme_, i) => (
          <button
            key={theme_}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={theme === theme_}
            tabIndex={theme === theme_ ? 0 : -1}
            onClick={() => choose(theme_)}
          >
            {t.labels[theme_]}
          </button>
        ))}
      </div>
      <p className="small" style={{ marginTop: '0.5rem' }}>
        {t.hint}
      </p>
    </section>
  );
}
