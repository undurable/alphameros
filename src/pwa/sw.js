/* Alphameros service worker. Template: src/pwa/integration.mjs fills in the
 * version and the precache list at build time and writes dist/sw.js.
 *
 * - The app shell (scripts, styles, fonts, icons) and the main pages are
 *   cached at install, per release.
 * - Pages: network first, so they are always fresh online; a page seen once
 *   opens offline. Lesson pages are cached as they are visited.
 * - /api/ is never cached: the learner client keeps answers in its own outbox
 *   and syncs them when the connection comes back.
 * - A new release waits until the learner chooses to reload (no reload in the
 *   middle of a lesson).
 */
const VERSION = '__VERSION__';
const PRECACHE = /* __PRECACHE__ */ [];
const SHELL = `alphameros-shell-${VERSION}`;
const PAGES = `alphameros-pages-${VERSION}`;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('alphameros-') && key !== SHELL && key !== PAGES)
          await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  event.respondWith(request.mode === 'navigate' ? page(request, url) : asset(request));
});

async function page(request, url) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(PAGES);
      await cache.put(url.pathname, response.clone());
    }
    return response;
  } catch {
    return (await caches.match(url.pathname)) ?? offlinePage(url);
  }
}

async function asset(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && response.type === 'basic') {
    const cache = await caches.open(PAGES);
    await cache.put(request, response.clone());
  }
  return response;
}

function offlinePage(url) {
  const it = url.pathname === '/it/' || url.pathname.startsWith('/it/');
  const [lang, title, text, link, href] = it
    ? [
        'it',
        'Sei offline',
        'Questa pagina non è ancora salvata su questo dispositivo. Le pagine già aperte funzionano anche offline.',
        'Torna alle lezioni',
        '/it/learn/',
      ]
    : [
        'en',
        'You are offline',
        'This page is not saved on this device yet. Pages you have opened before work offline too.',
        'Back to lessons',
        '/learn/',
      ];
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} · Alphameros</title></head><body><main><h1>${title}</h1><p>${text}</p><p><a href="${href}">${link}</a></p></main></body></html>`;
  return new Response(html, {
    status: 503,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}
