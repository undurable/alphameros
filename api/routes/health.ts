import { Hono } from 'hono';
import { sql } from 'drizzle-orm';
import type { AppEnv } from '../app.ts';

export const health = new Hono<AppEnv>().get('/', (c) => {
  const db = c.get('db');
  try {
    db.get(sql`select 1`);
    return c.json({ status: 'ok', db: 'ok' });
  } catch {
    return c.json({ status: 'error', db: 'unavailable' }, 503);
  }
});
