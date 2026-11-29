import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { getTheme, setTheme, THEMES, type Theme } from '../lib/theme.ts';

const LABELS: Record<Theme, string> = { system: 'System', light: 'Light', dark: 'Dark' };

/** System / Light / Dark, as a radio group (arrow keys move the choice). */
export function ThemePicker() {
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
      <h2 id="appearance">Appearance</h2>
      <div
        className="segmented"
        role="radiogroup"
        aria-labelledby="appearance"
        onKeyDown={onKeyDown}
      >
        {THEMES.map((t, i) => (
          <button
            key={t}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={theme === t}
            tabIndex={theme === t ? 0 : -1}
            onClick={() => choose(t)}
          >
            {LABELS[t]}
          </button>
        ))}
      </div>
      <p className="small" style={{ marginTop: '0.5rem' }}>
        System follows your device. The choice is saved in this browser.
      </p>
    </section>
  );
}
