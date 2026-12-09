// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://alphameros.undurable.com',
  output: 'static',
  trailingSlash: 'always',
  integrations: [
    react(),
    sitemap({
      // Personal, app-only pages carry noindex: keep them out of the sitemap too.
      filter: (page) => !/\/(account|words|review)\/$/.test(new URL(page).pathname),
      i18n: { defaultLocale: 'en', locales: { en: 'en', it: 'it' } },
    }),
  ],
  // No code blocks on the site; Shiki's inline styles would conflict with the CSP.
  markdown: { syntaxHighlight: false },
  security: {
    // Astro adds a CSP <meta> with hashes for its own inline scripts and styles.
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "connect-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
    },
  },
  server: { port: 4321 },
  vite: {
    server: {
      // In dev, forward API calls to the Hono server (npm run dev:api).
      proxy: { '/api': 'http://localhost:8787' },
    },
  },
});
