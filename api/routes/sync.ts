import { Hono } from 'hono';
import { SyncRequest } from '../../src/lib/api-schemas/index.ts';
import type { AppEnv } from '../app.ts';
import { requireUser } from '../middleware.ts';
import { getState, syncEvents } from '../sync-service.ts';

export const sync = new Hono<AppEnv>()
  .get('/state', requireUser, (c) => {
    return c.json({ serverNow: c.get('now')(), items: getState(c.get('db'), c.get('user').id) });
  })
  .post('/sync', requireUser, async (c) => {
    const parsed = SyncRequest.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'invalid_request' }, 400);
    const result = syncEvents(
      c.get('db'),
      c.get('catalog'),
      c.get('user').id,
      parsed.data.events,
      c.get('now')(),
    );
    return c.json(result);
  });
