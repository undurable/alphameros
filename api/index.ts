import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { openDb, runMigrations } from './db/client.ts';
import { loadEnv } from './env.ts';

const env = loadEnv();
const db = openDb(env.DATABASE_PATH);
runMigrations(db);

const app = createApp({ db, now: () => Date.now() });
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
