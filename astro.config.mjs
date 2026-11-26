// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://alphameros.undurable.com',
  output: 'static',
  server: { port: 4321 },
  vite: {
    server: {
      // In dev, forward API calls to the Hono server (npm run dev:api).
      proxy: { '/api': 'http://localhost:8787' },
    },
  },
});
