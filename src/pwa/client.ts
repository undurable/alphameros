/**
 * Page side of the PWA: register the service worker (production only), show a
 * quiet offline notice, and offer to reload when a new release is waiting.
 * The new release never takes over by itself, so a lesson is never cut short.
 */
import { messages } from '../lib/i18n/messages.ts';

function notice(className: string, text: string, first = false): HTMLDivElement {
  const box = document.createElement('div');
  box.className = `pwa-notice ${className}`;
  box.setAttribute('role', 'status');
  const p = document.createElement('p');
  p.textContent = text;
  box.append(p);
  box.hidden = true;
  if (first) document.body.prepend(box);
  else document.body.append(box);
  return box;
}

export function startPwa(): void {
  const t = messages(document.documentElement.lang === 'it' ? 'it' : 'en').pwa;

  // In the page flow, at the top: it pushes the page down instead of covering it.
  const offline = notice('pwa-offline', t.offline, true);
  offline.dataset['testid'] = 'offline-notice';
  const sync = () => {
    offline.hidden = navigator.onLine;
  };
  window.addEventListener('online', sync);
  window.addEventListener('offline', sync);
  sync();

  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

  let asked = false;
  const offerReload = (worker: ServiceWorker) => {
    const box = notice('pwa-update', t.update);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button primary';
    button.textContent = t.reload;
    button.addEventListener('click', () => {
      asked = true;
      worker.postMessage('skip-waiting');
    });
    box.append(button);
    box.hidden = false;
  };
  // Reload only when the learner asked for it: the first install also changes controller.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (asked) location.reload();
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        if (reg.waiting && navigator.serviceWorker.controller) offerReload(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing;
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) {
              offerReload(worker);
            }
          });
        });
      })
      .catch(() => {
        // No offline support (e.g. private mode): the site works as before.
      });
  });
}
