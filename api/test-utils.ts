/** Helpers for API tests: an app on in-memory SQLite with a fake clock and mailer. */
import { createApp } from './app.ts';
import { createAuth } from './auth.ts';
import { openDb, runMigrations, type Db } from './db/client.ts';
import { MemoryMailer } from './email/mailer.ts';
import { loadEnv } from './env.ts';

export const ORIGIN = 'http://localhost:4321';

export interface TestApp {
  app: ReturnType<typeof createApp>;
  db: Db;
  mailer: MemoryMailer;
  clock: { now: number };
  /** Sign in through the real magic-link flow; returns the Cookie header value. */
  signIn(email: string): Promise<string>;
  request(path: string, init?: RequestInit & { cookie?: string }): Promise<Response>;
}

export function createTestApp(
  catalog: Iterable<string> = ['letter:alpha', 'letter:beta', 'lemma:logos', 'pattern:declension'],
): TestApp {
  const db = openDb(':memory:');
  runMigrations(db);
  const env = loadEnv({ NODE_ENV: 'test', PUBLIC_ORIGIN: ORIGIN });
  const mailer = new MemoryMailer();
  const clock = { now: Date.UTC(2026, 0, 1) };
  const app = createApp({
    db,
    auth: createAuth({ db, env, mailer }),
    catalog: new Set(catalog),
    origin: ORIGIN,
    now: () => clock.now,
  });

  const request: TestApp['request'] = (path, init = {}) => {
    const { cookie, ...rest } = init;
    const headers = new Headers(rest.headers);
    headers.set('origin', ORIGIN);
    if (cookie) headers.set('cookie', cookie);
    if (rest.body && !headers.has('content-type')) headers.set('content-type', 'application/json');
    return Promise.resolve(app.request(`${ORIGIN}${path}`, { ...rest, headers }));
  };

  const signIn: TestApp['signIn'] = async (email) => {
    const res = await request('/api/auth/sign-in/magic-link', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    if (res.status !== 200)
      throw new Error(`magic link request failed: ${res.status} ${await res.text()}`);
    const mail = mailer.sent.at(-1);
    const url = mail?.text.match(/https?:\/\/\S+/)?.[0];
    if (!url) throw new Error('no magic link sent');
    const verify = await request(new URL(url).pathname + new URL(url).search);
    const cookies = verify.headers.getSetCookie().map((c) => c.split(';')[0]);
    if (!cookies.length) throw new Error(`verify set no cookie: ${verify.status}`);
    return cookies.join('; ');
  };

  return { app, db, mailer, clock, signIn, request };
}
