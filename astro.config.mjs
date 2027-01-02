// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import { swIntegration } from './src/pwa/integration.mjs';

export default defineConfig({
  site: 'https://alphameros.undurable.com',
  output: 'static',
  trailingSlash: 'always',
  integrations: [
    react(),
    sitemap({
      // Personal, app-only pages carry noindex: keep them out of the sitemap too.
      filter: (page) => !/\/(account|words|finds|review|oracle)\/$/.test(new URL(page).pathname),
      i18n: { defaultLocale: 'en', locales: { en: 'en', it: 'it' } },
    }),
    // Writes dist/sw.js (offline support) after the build.
    swIntegration(),
  ],
  // No code blocks on the site; Shiki's inline styles would conflict with the CSP.
  markdown: { syntaxHighlight: false },
  security: {
    // Astro adds a CSP <meta> with hashes for its own inline scripts and styles.
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        // Plausible, self-hosted: its script and the events it sends.
        "connect-src 'self' https://analytics.trnq.eu",
        "worker-src 'self'",
        "manifest-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
      scriptDirective: { resources: ["'self'", 'https://analytics.trnq.eu'] },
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
