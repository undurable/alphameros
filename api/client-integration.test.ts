/**
 * The real client (LearnerClient) talking to the real API (in-memory SQLite):
 * guest mode, merge on sign-in, a second device, sign-out, deletion.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { MeResponse, StateResponse, SyncResponse } from '../src/lib/api-schemas/index.ts';
import type { Api } from '../src/lib/sync/api.ts';
import { LearnerClient } from '../src/lib/sync/client.ts';
import { MemoryStorage } from '../src/lib/sync/storage.ts';
import { users } from './db/schema.ts';
import { createTestApp, type TestApp } from './test-utils.ts';

let t: TestApp;
beforeEach(() => {
  t = createTestApp();
});
afterEach(() => t.db.$client.close());

/** An Api bound to the test server, with its own cookie jar (one device). */
function device(): { api: Api; signIn(email: string): Promise<void>; jar: { cookie: string } } {
  const jar = { cookie: '' };
  const req = async (path: string, init: RequestInit = {}) =>
    t.request(path, { ...init, cookie: jar.cookie });
  const api: Api = {
    async me() {
      const res = await req('/api/me');
      return res.status === 401 ? null : MeResponse.parse(await res.json()).user;
    },
    async state() {
      return StateResponse.parse(await (await req('/api/state')).json());
    },
    async sync(body) {
      const res = await req('/api/sync', { method: 'POST', body: JSON.stringify(body) });
      if (!res.ok) throw new Error(String(res.status));
      return SyncResponse.parse(await res.json());
    },
    async requestMagicLink() {},
    async signOut() {
      await req('/api/auth/sign-out', { method: 'POST', body: '{}' });
      jar.cookie = '';
    },
    async deleteAccount() {
      await req('/api/me', { method: 'DELETE' });
      jar.cookie = '';
    },
  };
  return {
    api,
    jar,
    async signIn(email) {
      jar.cookie = await t.signIn(email);
    },
  };
}

const client = (api: Api, storage = new MemoryStorage()) =>
  new LearnerClient({ storage, api, clock: () => t.clock.now, uuid: randomUUID });

describe('guest → account → another device', () => {
  it('keeps progress across sign-up and devices', async () => {
    // Device A, as a guest.
    const a = device();
    const storageA = new MemoryStorage();
    const learnerA = client(a.api, storageA);
    expect((await learnerA.init()).user).toBeNull();
    await learnerA.record([
      { itemType: 'letter', itemId: 'alpha', result: 'correct' },
      { itemType: 'letter', itemId: 'beta', result: 'incorrect' },
    ]);
    let snap = await learnerA.snapshot();
    expect(snap.pending).toBe(2);
    expect(snap.items.get('letter:alpha')?.vitality).toBe(1);

    // Sign up: the guest outbox is merged into the new account.
    t.clock.now += 60_000;
    await a.signIn('learner@example.com');
    snap = await learnerA.init();
    expect(snap.user?.email).toBe('learner@example.com');
    expect(snap.pending).toBe(0);
    expect(snap.items.get('letter:alpha')?.lastSeen).toBe(t.clock.now); // server time

    // Device B: sign in, find the same progress.
    const b = device();
    await b.signIn('learner@example.com');
    const learnerB = client(b.api);
    const snapB = await learnerB.init();
    expect([...snapB.items.keys()].sort()).toEqual(['letter:alpha', 'letter:beta']);
    expect(snapB.items.get('letter:beta')?.lapses).toBe(1);

    // Review on B, refresh on A.
    t.clock.now += 86_400_000;
    await learnerB.record([{ itemType: 'letter', itemId: 'beta', result: 'correct' }]);
    await learnerA.refresh();
    expect((await learnerA.snapshot()).items.get('letter:beta')?.reviews).toBe(2);

    // Sign out on A wipes the device copy.
    await learnerA.signOut();
    expect(await storageA.getItems()).toEqual([]);
    expect((await learnerA.snapshot()).user).toBeNull();

    // Delete from B: nothing left on the server.
    await learnerB.deleteAccount();
    expect(t.db.select().from(users).all()).toEqual([]);
  });

  it('keeps events in the outbox while offline and sends them later', async () => {
    const d = device();
    await d.signIn('offline@example.com');
    let online = false;
    const flaky: Api = {
      ...d.api,
      sync: (body) => (online ? d.api.sync(body) : Promise.reject(new Error('offline'))),
    };
    const learner = client(flaky);
    await learner.init();
    await learner.record([{ itemType: 'lemma', itemId: 'logos', result: 'correct' }]);
    expect((await learner.snapshot()).pending).toBe(1);
    expect((await learner.snapshot()).offline).toBe(true);

    online = true;
    await learner.flush();
    const snap = await learner.snapshot();
    expect(snap.pending).toBe(0);
    expect(snap.offline).toBe(false);
    expect(snap.items.get('lemma:logos')?.reviews).toBe(1);
  });

  it('drops events the server rejects', async () => {
    const d = device();
    await d.signIn('x@example.com');
    const learner = client(d.api);
    await learner.init();
    await learner.record([{ itemType: 'lemma', itemId: 'removed-word', result: 'correct' }]);
    const snap = await learner.snapshot();
    expect(snap.pending).toBe(0);
    expect(snap.items.has('lemma:removed-word')).toBe(false);
  });

  it('switching accounts on a device does not leak the previous cache', async () => {
    const d = device();
    const storage = new MemoryStorage();
    await d.signIn('first@example.com');
    const first = client(d.api, storage);
    await first.init();
    await first.record([{ itemType: 'letter', itemId: 'alpha', result: 'correct' }]);

    // Session replaced by another account without a clean sign-out.
    await d.signIn('second@example.com');
    const snap = await client(d.api, storage).init();
    expect(snap.user?.email).toBe('second@example.com');
    expect(snap.items.size).toBe(0);
  });
});
