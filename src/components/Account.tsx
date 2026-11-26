import { useState } from 'react';
import { useLearner } from './learner.ts';

const ERRORS: Record<string, string> = {
  INVALID_TOKEN: 'That sign-in link is invalid or has already been used. Ask for a new one.',
  EXPIRED_TOKEN: 'That sign-in link has expired. Ask for a new one.',
};

export default function Account() {
  const { client, snapshot } = useLearner();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const linkError = new URLSearchParams(globalThis.location?.search ?? '').get('error');

  if (!snapshot) return <p>Loading…</p>;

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
      <section>
        <h2>Sign in or create an account</h2>
        {linkError && (
          <p className="error" role="alert">
            {ERRORS[linkError] ?? 'Sign-in failed. Please try again.'}
          </p>
        )}
        {snapshot.pending > 0 && (
          <p>Your guest progress on this device will be added to your account when you sign in.</p>
        )}
        {status === 'sent' ? (
          <p role="status" data-testid="link-sent">
            Check your inbox: we sent a sign-in link to <strong>{email}</strong>. It works once and
            expires in 15 minutes.
          </p>
        ) : (
          <form action={sendLink}>
            <label htmlFor="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button type="submit" className="primary" disabled={status === 'sending'}>
              {status === 'sending' ? 'Sending…' : 'Email me a sign-in link'}
            </button>
            {status === 'error' && (
              <p className="error" role="alert">
                Could not send the link. Wait a minute and try again.
              </p>
            )}
            <p className="small">
              No password. We store your email and your learning progress, nothing else. See the{' '}
              <a href="/privacy/">privacy policy</a>.
            </p>
          </form>
        )}
      </section>
    );
  }

  return (
    <section>
      <h2>Your account</h2>
      <p data-testid="signed-in-as">
        Signed in as <strong>{snapshot.user.email}</strong>.
        {snapshot.pending > 0 && ` ${snapshot.pending} review(s) waiting to sync.`}
      </p>
      <p className="actions">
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
      </p>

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
    </section>
  );
}
