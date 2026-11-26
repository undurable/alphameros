import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { secureHeaders } from 'hono/secure-headers';
import type { Auth } from './auth.ts';
import type { Db } from './db/client.ts';
import { sameOriginWrites } from './middleware.ts';
import { me } from './routes/me.ts';
import { health } from './routes/health.ts';
import { sync } from './routes/sync.ts';
import type { Catalog } from './sync-service.ts';

export interface AppDeps {
  db: Db;
  auth: Auth;
  /** Known content items; review events for anything else are rejected. */
  catalog: Catalog;
  /** Public origin; mutating requests from other origins are refused. */
  origin: string;
  /** Injected clock, so handlers never call Date.now() directly. */
  now: () => number;
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
}

export type AppEnv = { Variables: AppDeps & { user: SessionUser | null } };

/** Build the app. Exported separately from the server so tests can call it directly. */
export function createApp(deps: AppDeps) {
  const app = new Hono<AppEnv>();
  app.use('/api/*', secureHeaders());
  app.use('/api/*', bodyLimit({ maxSize: 256 * 1024 }));
  app.use('/api/*', async (c, next) => {
    c.set('db', deps.db);
    c.set('auth', deps.auth);
    c.set('catalog', deps.catalog);
    c.set('origin', deps.origin);
    c.set('now', deps.now);
    c.set('user', null);
    await next();
  });

  // Better Auth handles its own routes, including CSRF checks.
  app.on(['GET', 'POST'], '/api/auth/*', (c) => deps.auth.handler(c.req.raw));

  // Our own cookie-authenticated routes: refuse cross-origin writes.
  app.use('/api/*', sameOriginWrites(deps.origin));
  app.route('/api/health', health);
  app.route('/api', sync);
  app.route('/api/me', me);

  app.notFound((c) =>
    c.req.path.startsWith('/api/') ? c.json({ error: 'not_found' }, 404) : c.text('Not found', 404),
  );
  app.onError((err, c) => {
    console.error(err);
    return c.json({ error: 'internal_error' }, 500);
  });
  return app;
}
