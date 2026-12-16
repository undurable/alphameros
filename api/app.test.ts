import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { DECAY } from '../src/lib/decay/config.ts';
import type { StateResponse, SyncResponse } from '../src/lib/api-schemas/index.ts';
import { learnerItems, reviewEvents, sessions, users, verifications } from './db/schema.ts';
import { loadEnv } from './env.ts';
import { createTestApp, type TestApp } from './test-utils.ts';

let t: TestApp;
beforeEach(() => {
  t = createTestApp();
});
afterEach(() => t.db.$client.close());

const ev = (
  itemId = 'alpha',
  result: 'correct' | 'incorrect' = 'correct',
  itemType = 'letter',
) => ({
  id: randomUUID(),
  itemType,
  itemId,
  result,
});

const postSync = (cookie: string, events: unknown[]) =>
  t.request('/api/sync', { method: 'POST', cookie, body: JSON.stringify({ events }) });

describe('health and errors', () => {
  it('GET /api/health reports ok with security headers', async () => {
    const res = await t.request('/api/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok', db: 'ok' });
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
  });

  it('GET /api/health reports 503 when the database is closed', async () => {
    t.db.$client.close();
    const res = await t.request('/api/health');
    expect(res.status).toBe(503);
    t = createTestApp(); // so afterEach can close something
  });

  it('unknown API routes return JSON 404', async () => {
    const res = await t.request('/api/nope');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'not_found' });
  });
});

describe('auth', () => {
  it('protected routes need a session', async () => {
    expect((await t.request('/api/me')).status).toBe(401);
    expect((await t.request('/api/state')).status).toBe(401);
    expect((await postSync('', [])).status).toBe(401);
  });

  it('magic link creates the user and a session', async () => {
    const cookie = await t.signIn('reader@example.com');
    const res = await t.request('/api/me', { cookie });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { user: { email: string } };
    expect(body.user.email).toBe('reader@example.com');
  });

  it('stores magic-link tokens hashed and sessions without IP or user agent', async () => {
    await t.signIn('reader@example.com');
    const mailToken = new URL(
      t.mailer.sent[0]?.text.match(/https?:\/\/\S+/)?.[0] ?? '',
    ).searchParams.get('token');
    const stored = t.db.select().from(verifications).all();
    for (const row of stored) expect(row.identifier).not.toContain(mailToken);
    const [s] = t.db.select().from(sessions).all();
    expect(s?.ipAddress).toBeNull();
    expect(s?.userAgent).toBeNull();
  });

  it('a magic link works only once', async () => {
    await t.request('/api/auth/sign-in/magic-link', {
      method: 'POST',
      body: JSON.stringify({ email: 'once@example.com' }),
    });
    const url = new URL(t.mailer.sent[0]?.text.match(/https?:\/\/\S+/)?.[0] ?? '');
    const first = await t.request(url.pathname + url.search);
    expect(first.headers.getSetCookie().length).toBeGreaterThan(0);
    const second = await t.request(url.pathname + url.search);
    expect(second.headers.getSetCookie().join()).not.toContain('session_token=');
  });

  it('writes the sign-in email in the language of the page that asked', async () => {
    for (const callbackURL of ['/learn/', '/it/learn/']) {
      await t.request('/api/auth/sign-in/magic-link', {
        method: 'POST',
        body: JSON.stringify({ email: 'lang@example.com', callbackURL }),
      });
    }
    const [en, it] = t.mailer.sent;
    expect(en?.subject).toBe('Your Alphameros sign-in link');
    expect(it?.subject).toBe('Il tuo link di accesso ad Alphameros');
    expect(it?.text).toContain('Apri questo link');
    const link = new URL(it?.text.match(/https?:\/\/\S+/)?.[0] ?? '');
    expect(link.searchParams.get('callbackURL')).toBe('/it/learn/');
  });

  it('refuses cross-origin writes to our routes', async () => {
    const cookie = await t.signIn('reader@example.com');
    const res = await t.app.request('http://localhost:4321/api/me', {
      method: 'DELETE',
      headers: { cookie, origin: 'https://evil.example', 'content-type': 'application/json' },
    });
    expect(res.status).toBe(403);
    expect(t.db.select().from(users).all()).toHaveLength(1);
  });
});

describe('sync', () => {
  it('stores events with server time and returns derived state', async () => {
    const cookie = await t.signIn('a@example.com');
    const res = await postSync(cookie, [
      { ...ev('alpha'), clientAt: 42 },
      ev('logos', 'incorrect', 'lemma'),
    ]);
    expect(res.status).toBe(200);
    const body = (await res.json()) as SyncResponse;
    expect(body.rejected).toEqual([]);
    expect(body.serverNow).toBe(t.clock.now);
    expect(body.items).toEqual([
      expect.objectContaining({
        itemType: 'lemma',
        itemId: 'logos',
        vitality: DECAY.failureVitality,
        lapses: 1,
      }),
      expect.objectContaining({
        itemType: 'letter',
        itemId: 'alpha',
        vitality: 1,
        tau: DECAY.initialTau,
        lastSeen: t.clock.now,
      }),
    ]);
    const [stored] = t.db.select().from(reviewEvents).all();
    expect(stored?.at).toBe(t.clock.now);
    expect(stored?.clientAt).toBe(42);
  });

  it('is idempotent: resending the same events changes nothing', async () => {
    const cookie = await t.signIn('a@example.com');
    const events = [ev('alpha'), ev('alpha')];
    const first = (await (await postSync(cookie, events)).json()) as SyncResponse;
    t.clock.now += 3_600_000;
    const second = (await (await postSync(cookie, events)).json()) as SyncResponse;
    expect(second.accepted).toEqual(events.map((e) => e.id));
    expect(second.items).toEqual(first.items);
    expect(t.db.select().from(reviewEvents).all()).toHaveLength(2);
  });

  it('rejects events for unknown items without failing the batch', async () => {
    const cookie = await t.signIn('a@example.com');
    const bad = ev('nonexistent');
    const good = ev('beta');
    const body = (await (await postSync(cookie, [bad, good])).json()) as SyncResponse;
    expect(body.rejected).toEqual([{ id: bad.id, reason: 'unknown_item' }]);
    expect(body.accepted).toEqual([good.id]);
  });

  it('accepts reviews of grammar patterns', async () => {
    const cookie = await t.signIn('a@example.com');
    const e = ev('declension', 'correct', 'pattern');
    const body = (await (await postSync(cookie, [e])).json()) as SyncResponse;
    expect(body.accepted).toEqual([e.id]);
    expect(body.items.map((i) => `${i.itemType}:${i.itemId}`)).toContain('pattern:declension');
  });

  it('accepts solved steps of the oracle game, and only known ones', async () => {
    t.db.$client.close();
    t = createTestApp(['letter:alpha', 'oracle:vestibule-mouth']);
    const cookie = await t.signIn('a@example.com');
    const good = ev('vestibule-mouth', 'correct', 'oracle');
    const unknown = ev('no-such-tablet', 'correct', 'oracle');
    const body = (await (await postSync(cookie, [good, unknown])).json()) as SyncResponse;
    expect(body.accepted).toEqual([good.id]);
    expect(body.rejected).toEqual([{ id: unknown.id, reason: 'unknown_item' }]);
    expect(body.items.map((i) => `${i.itemType}:${i.itemId}`)).toContain('oracle:vestibule-mouth');
  });

  it('validates the payload', async () => {
    const cookie = await t.signIn('a@example.com');
    expect((await postSync(cookie, [{ id: 'not-a-uuid' }])).status).toBe(400);
    const tooMany = Array.from({ length: 501 }, () => ev());
    expect((await postSync(cookie, tooMany)).status).toBe(400);
  });

  it('merges guest events into existing progress (another device)', async () => {
    const deviceA = await t.signIn('a@example.com');
    await postSync(deviceA, [ev('alpha')]);
    t.clock.now += 2 * 86_400_000;

    // Device B: guest reviews, then sign-in, then upload of the guest outbox.
    const deviceB = await t.signIn('a@example.com');
    const merged = (await (
      await postSync(deviceB, [ev('alpha'), ev('beta')])
    ).json()) as SyncResponse;
    const alpha = merged.items.find((i) => i.itemId === 'alpha');
    expect(alpha).toMatchObject({ reviews: 2, vitality: 1, lastSeen: t.clock.now });
    expect(alpha?.tau).toBeGreaterThan(DECAY.initialTau);

    // Device A sees the same state.
    const state = (await (
      await t.request('/api/state', { cookie: deviceA })
    ).json()) as StateResponse;
    expect(state.items).toEqual(merged.items);
  });

  it('keeps users apart', async () => {
    const a = await t.signIn('a@example.com');
    const b = await t.signIn('b@example.com');
    await postSync(a, [ev('alpha')]);
    const state = (await (await t.request('/api/state', { cookie: b })).json()) as StateResponse;
    expect(state.items).toEqual([]);
  });
});

describe('account', () => {
  it('exports all user data as a JSON attachment', async () => {
    const cookie = await t.signIn('a@example.com');
    await postSync(cookie, [ev('alpha')]);
    const res = await t.request('/api/me/export', { cookie });
    expect(res.headers.get('content-disposition')).toContain('attachment');
    const data = (await res.json()) as Record<string, unknown[]> & { user: { email: string } };
    expect(data.user.email).toBe('a@example.com');
    expect(data['reviewEvents']).toHaveLength(1);
    expect(data['learnerItems']).toHaveLength(1);
    expect(data['sessions']).toHaveLength(1);
  });

  it('deleting the account removes every row and ends the session', async () => {
    const cookie = await t.signIn('gone@example.com');
    await t.signIn('stay@example.com');
    await postSync(cookie, [ev('alpha'), ev('logos', 'correct', 'lemma')]);
    // A pending magic link for the same address must go too.
    await t.request('/api/auth/sign-in/magic-link', {
      method: 'POST',
      body: JSON.stringify({ email: 'gone@example.com' }),
    });

    const res = await t.request('/api/me', { method: 'DELETE', cookie });
    expect(res.status).toBe(200);
    expect(res.headers.getSetCookie().join()).toContain('session_token=;');

    const remaining = t.db.select({ email: users.email }).from(users).all();
    expect(remaining).toEqual([{ email: 'stay@example.com' }]);
    expect(t.db.select().from(reviewEvents).all()).toEqual([]);
    expect(t.db.select().from(learnerItems).all()).toEqual([]);
    expect(t.db.select().from(sessions).all()).toHaveLength(1); // stay@'s session only
    expect(
      t.db
        .select()
        .from(verifications)
        .all()
        .filter((v) => v.value.includes('gone@example.com')),
    ).toEqual([]);
    expect((await t.request('/api/me', { cookie })).status).toBe(401);
  });
});

describe('loadEnv', () => {
  it('applies development defaults', () => {
    expect(loadEnv({})).toMatchObject({ PORT: 8787, NODE_ENV: 'development', MAILER: 'console' });
  });

  it('treats empty values as unset', () => {
    expect(loadEnv({ BETTER_AUTH_SECRET: '', SMTP_URL: '' }).BETTER_AUTH_SECRET).toHaveLength(45);
  });

  it('fails fast on bad values', () => {
    expect(() => loadEnv({ PORT: 'abc' })).toThrow(/Invalid environment/);
  });

  it('allows the console mailer on HTTPS only when explicitly enabled for tests', () => {
    const base = {
      PUBLIC_ORIGIN: 'https://alphameros.undurable.com',
      BETTER_AUTH_SECRET: 'x'.repeat(40),
    };
    expect(() => loadEnv({ ...base, MAILER: 'console' })).toThrow(/MAILER/);
    expect(
      loadEnv({ ...base, MAILER: 'console', ALLOW_CONSOLE_MAILER: 'true' }).ALLOW_CONSOLE_MAILER,
    ).toBe(true);
    expect(() => loadEnv({ ...base, MAILER: 'file', ALLOW_CONSOLE_MAILER: 'true' })).toThrow(
      /MAILER/,
    );
  });

  it('refuses the dev secret and console mailer on an HTTPS origin', () => {
    expect(() => loadEnv({ PUBLIC_ORIGIN: 'https://alphameros.undurable.com' })).toThrow(
      /BETTER_AUTH_SECRET[\s\S]*MAILER/,
    );
    expect(
      loadEnv({
        PUBLIC_ORIGIN: 'https://alphameros.undurable.com',
        BETTER_AUTH_SECRET: 'x'.repeat(40),
        MAILER: 'smtp',
        SMTP_URL: 'smtp://localhost:25',
      }).MAILER,
    ).toBe('smtp');
  });
});
