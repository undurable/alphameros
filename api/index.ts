import { resolve } from 'node:path';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { createApp } from './app.ts';
import { createAuth } from './auth.ts';
import { loadCatalog } from './catalog.ts';
import { openDb, runMigrations } from './db/client.ts';
import { createMailer } from './email/mailer.ts';
import { loadEnv } from './env.ts';

const env = loadEnv();
if (env.MAILER === 'console' && env.PUBLIC_ORIGIN.startsWith('https:')) {
  console.warn(
    '[warning] MAILER=console on a public origin: sign-in links are only written to this log. Test use only.',
  );
}
const db = openDb(env.DATABASE_PATH);
runMigrations(db);

const app = createApp({
  db,
  auth: createAuth({ db, env, mailer: createMailer(env) }),
  catalog: loadCatalog(resolve(import.meta.dirname, '../content')),
  origin: env.PUBLIC_ORIGIN,
  now: () => Date.now(),
});

if (env.STATIC_DIR) {
  // Single-process mode (e2e tests, quick local runs). In production Caddy serves the site.
  const root = env.STATIC_DIR;
  app.use(
    '*',
    serveStatic({
      root,
      rewriteRequestPath: (path) =>
        path.endsWith('/')
          ? `${path}index.html`
          : /\.[a-z0-9]+$/i.test(path)
            ? path
            : `${path}/index.html`,
    }),
  );
}

const server = serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  console.info(`alphameros api listening on :${info.port}`);
});

function shutdown(): void {
  server.close(() => {
    db.$client.close();
    process.exit(0);
  });
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
