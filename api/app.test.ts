import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { createApp } from './app.ts';
import { openDb, runMigrations, type Db } from './db/client.ts';
import { learnerItems, reviewEvents, users } from './db/schema.ts';
import { loadEnv } from './env.ts';

let db: Db;

beforeEach(() => {
  db = openDb(':memory:');
  runMigrations(db);
});
afterEach(() => db.$client.close());

describe('GET /api/health', () => {
  it('reports ok when the database answers', async () => {
    const app = createApp({ db, now: () => 0 });
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok', db: 'ok' });
  });

  it('reports 503 when the database is closed', async () => {
    const app = createApp({ db, now: () => 0 });
    db.$client.close();
    const res = await app.request('/api/health');
    expect(res.status).toBe(503);
    db = openDb(':memory:'); // so afterEach can close something
  });

  it('sets security headers', async () => {
    const res = await createApp({ db, now: () => 0 }).request('/api/health');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
  });
});

describe('unknown routes', () => {
  it('return JSON 404', async () => {
    const res = await createApp({ db, now: () => 0 }).request('/api/nope');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'not_found' });
  });
});

describe('database', () => {
  it('runs migrations idempotently', () => {
    expect(() => runMigrations(db)).not.toThrow();
  });

  it('deleting a user cascades to review events and learner items', () => {
    db.insert(users).values({ id: 'u1', email: 'a@example.com' }).run();
    db.insert(reviewEvents)
      .values({
        userId: 'u1',
        clientEventId: 'e1',
        itemType: 'letter',
        itemId: 'alpha',
        result: 'correct',
        at: 1,
      })
      .run();
    db.insert(learnerItems)
      .values({
        userId: 'u1',
        itemType: 'letter',
        itemId: 'alpha',
        vitality: 1,
        tau: 1,
        lastSeen: 1,
      })
      .run();

    db.delete(users).where(eq(users.id, 'u1')).run();

    expect(db.select().from(reviewEvents).all()).toEqual([]);
    expect(db.select().from(learnerItems).all()).toEqual([]);
  });

  it('rejects a duplicate client event id for the same user', () => {
    db.insert(users).values({ id: 'u1', email: 'a@example.com' }).run();
    const event = {
      userId: 'u1',
      clientEventId: 'e1',
      itemType: 'letter' as const,
      itemId: 'alpha',
      result: 'correct' as const,
      at: 1,
    };
    db.insert(reviewEvents).values(event).run();
    expect(() => db.insert(reviewEvents).values(event).run()).toThrow(/UNIQUE/);
  });
});

describe('loadEnv', () => {
  it('applies defaults', () => {
    expect(loadEnv({})).toMatchObject({ PORT: 8787, NODE_ENV: 'development' });
  });

  it('fails fast on bad values', () => {
    expect(() => loadEnv({ PORT: 'abc' })).toThrow(/Invalid environment/);
  });
});
