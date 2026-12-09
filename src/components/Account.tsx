import { useState } from 'react';
import { localePath, type Locale } from '../lib/i18n/locales.ts';
import { messages } from '../lib/i18n/messages.ts';
import { useLearner } from './learner.ts';
import { SoundPicker } from './SoundPicker.tsx';
import { ThemePicker } from './ThemePicker.tsx';

function Pronunciation({ locale }: { locale: Locale }) {
  const t = messages(locale).account;
  return (
    <section>
      <h2>{t.pronunciationTitle}</h2>
      <p className="small">{t.pronunciation}</p>
    </section>
  );
}

export default function Account({ locale }: { locale: Locale }) {
  const m = messages(locale);
  const t = m.account;
  const { client, snapshot } = useLearner();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const linkError = new URLSearchParams(globalThis.location?.search ?? '').get('error');

  if (!snapshot) return <p className="muted">{m.loading}</p>;

  async function sendLink(form: FormData) {
    setStatus('sending');
    try {
      await client.requestMagicLink(String(form.get('email') ?? '').trim(), locale);
      setStatus('sent');
    } catch {
      setStatus('error');
    }
  }

  if (!snapshot.user) {
    return (
      <>
        <section className="sheet">
          <h2 style={{ marginTop: 0 }}>{t.signInTitle}</h2>
          {linkError && (
            <p className="error" role="alert">
              {t.errors[linkError] ?? t.signInFailed}
            </p>
          )}
          {status === 'sent' ? (
            <p role="status" data-testid="link-sent">
              {t.sent[0]}
              <strong>{email}</strong>
              {t.sent[1]}
            </p>
          ) : (
            <form action={sendLink}>
              <p className="small">
                {t.noPassword}
                {snapshot.pending > 0 && t.guestComes}
              </p>
              <label htmlFor="email">{t.email}</label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder={t.emailPlaceholder}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <button type="submit" className="primary block" disabled={status === 'sending'}>
                {status === 'sending' ? t.sending : t.sendLink}
              </button>
              {status === 'error' && (
                <p className="error" role="alert" style={{ marginTop: '0.75rem' }}>
                  {t.sendError}
                </p>
              )}
            </form>
          )}
        </section>
        <ThemePicker locale={locale} />
        <SoundPicker locale={locale} />
        <Pronunciation locale={locale} />
        <p className="small" style={{ marginTop: '1.5rem' }}>
          {t.weKeep} <a href={localePath(locale, '/privacy/')}>{t.privacy}</a>
        </p>
      </>
    );
  }

  return (
    <>
      <section className="card">
        <p data-testid="signed-in-as" style={{ marginBottom: '0.75rem' }}>
          {t.signedInAs[0]}
          <strong>{snapshot.user.email}</strong>
          {t.signedInAs[1]}
          {snapshot.pending > 0 && t.pending(snapshot.pending)}
        </p>
        <div className="actions">
          <a className="button" href="/api/me/export" download="alphameros-export.json">
            {t.download}
          </a>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await client.signOut();
              setBusy(false);
            }}
          >
            {t.signOut}
          </button>
        </div>
      </section>
      <ThemePicker locale={locale} />
      <SoundPicker locale={locale} />
      <Pronunciation locale={locale} />

      <details className="danger-zone">
        <summary>{t.deleteTitle}</summary>
        <p>
          {t.deleteText[0]}
          <strong>{t.deleteWord}</strong>
          {t.deleteText[1]}
        </p>
        <form
          action={async () => {
            setBusy(true);
            await client.deleteAccount();
            setBusy(false);
            window.location.assign(`${localePath(locale, '/')}?deleted=1`);
          }}
        >
          <label htmlFor="confirm-delete">{t.confirmation}</label>
          <input
            id="confirm-delete"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="off"
          />
          <button type="submit" className="danger" disabled={confirm !== t.deleteWord || busy}>
            {t.deleteButton}
          </button>
        </form>
      </details>
    </>
  );
}
