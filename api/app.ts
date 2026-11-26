import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import type { Db } from './db/client.ts';
import { health } from './routes/health.ts';

export interface AppDeps {
  db: Db;
  /** Injected clock, so handlers never call Date.now() directly. */
  now: () => number;
}

export type AppEnv = { Variables: AppDeps };

/** Build the Hono app. Exported separately from the server so tests can call it directly. */
export function createApp(deps: AppDeps) {
  const app = new Hono<AppEnv>().basePath('/api');
  app.use(secureHeaders());
  app.use(async (c, next) => {
    c.set('db', deps.db);
    c.set('now', deps.now);
    await next();
  });
  app.route('/health', health);
  app.notFound((c) => c.json({ error: 'not_found' }, 404));
  app.onError((err, c) => {
    console.error(err);
    return c.json({ error: 'internal_error' }, 500);
  });
  return app;
}
