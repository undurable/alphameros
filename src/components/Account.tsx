import { useState } from 'react';
import { useLearner } from './learner.ts';
import { ThemePicker } from './ThemePicker.tsx';

const ERRORS: Record<string, string> = {
  INVALID_TOKEN: 'That sign-in link is invalid or has already been used. Ask for a new one.',
  EXPIRED_TOKEN: 'That sign-in link has expired. Ask for a new one.',
};

function Pronunciation() {
  return (
    <section>
      <h2>Pronunciation</h2>
      <p className="small">
        Erasmian, the convention most schools teach. It is a teaching convention, not a claim about
        how Greek sounded at any one time.
      </p>
    </section>
  );
}

export default function Account() {
  const { client, snapshot } = useLearner();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const linkError = new URLSearchParams(globalThis.location?.search ?? '').get('error');

  if (!snapshot) return <p className="muted">Loading…</p>;

  async function sendLink(form: FormData) {
    setStatus('sending');
    try {
      await client.requestMagicLink(String(form.get('email') ?? '').trim());
      setStatus('sent');
    } catch {
      setStatus('error');
    }
  }

  if (!snapshot.user) {
    return (
      <>
        <section className="sheet">
          <h2 style={{ marginTop: 0 }}>Sign in or create an account</h2>
          {linkError && (
            <p className="error" role="alert">
              {ERRORS[linkError] ?? 'Sign-in failed. Please try again.'}
            </p>
          )}
          {status === 'sent' ? (
            <p role="status" data-testid="link-sent">
              Check your inbox: we sent a sign-in link to <strong>{email}</strong>. It works once
              and expires in 15 minutes.
            </p>
          ) : (
            <form action={sendLink}>
              <p className="small">
                We email you a link that signs you in. No password.
                {snapshot.pending > 0 && ' Your guest progress on this device comes with you.'}
              </p>
              <label htmlFor="email">Email</label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <button type="submit" className="primary block" disabled={status === 'sending'}>
                {status === 'sending' ? 'Sending…' : 'Email me a sign-in link'}
              </button>
              {status === 'error' && (
                <p className="error" role="alert" style={{ marginTop: '0.75rem' }}>
                  Could not send the link. Wait a minute and try again.
                </p>
              )}
            </form>
          )}
        </section>
        <ThemePicker />
        <Pronunciation />
        <p className="small" style={{ marginTop: '1.5rem' }}>
          We keep your email and your progress, nothing else. <a href="/privacy/">Privacy</a>
        </p>
      </>
    );
  }

  return (
    <>
      <section className="card">
        <p data-testid="signed-in-as" style={{ marginBottom: '0.75rem' }}>
          Signed in as <strong>{snapshot.user.email}</strong>.
          {snapshot.pending > 0 && ` ${snapshot.pending} review(s) waiting to sync.`}
        </p>
        <div className="actions">
          <a className="button" href="/api/me/export" download="alphameros-export.json">
            Download my data (JSON)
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
            Sign out
          </button>
        </div>
      </section>
      <ThemePicker />
      <Pronunciation />

      <details className="danger-zone">
        <summary>Delete my account</summary>
        <p>
          This permanently deletes your account and all your progress from our server and this
          browser. It cannot be undone. Type <strong>delete</strong> to confirm.
        </p>
        <form
          action={async () => {
            setBusy(true);
            await client.deleteAccount();
            setBusy(false);
            window.location.assign('/?deleted=1');
          }}
        >
          <label htmlFor="confirm-delete">Confirmation</label>
          <input
            id="confirm-delete"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="off"
          />
          <button type="submit" className="danger" disabled={confirm !== 'delete' || busy}>
            Delete my account
          </button>
        </form>
      </details>
    </>
  );
}
