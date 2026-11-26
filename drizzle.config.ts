import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'sqlite',
  schema: './api/db/schema.ts',
  out: './api/db/migrations',
  dbCredentials: { url: process.env['DATABASE_PATH'] ?? './data/alphameros.db' },
});
