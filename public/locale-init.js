// Language on arrival (see docs/decisions.md, 2026-12-17). A static file, not
// inline, so the Content Security Policy needs no hash for it; it runs in the
// <head>, before first paint, so an English page does not flash first.
//
// On an English page reached from outside the site, go to the same page in
// Italian if the visitor chose Italian with the EN · IT switch or, with no
// choice made, if the browser's first preferred language is Italian. Italian
// pages never redirect: an /it/ address is always honoured, and crawlers (which
// browse in English) still reach every Italian page.
(function () {
  var KEY = 'alphameros-locale';
  var stored;
  try {
    stored = localStorage.getItem(KEY);
  } catch {
    // Storage blocked: a choice could not be remembered, so never redirect,
    // or the EN link would bounce an Italian visitor straight back.
    return;
  }

  // Remember the choice made with the switch (links carry hreflang).
  document.addEventListener('click', function (event) {
    var link = event.target instanceof Element && event.target.closest('.lang-switch a[hreflang]');
    if (!link) return;
    try {
      localStorage.setItem(KEY, link.getAttribute('hreflang'));
    } catch {
      // Storage blocked: the choice lasts as long as the address.
    }
  });

  var path = location.pathname;
  if (path === '/it' || path.indexOf('/it/') === 0) return;

  // Moving around the site is never redirected: only the first page of a visit.
  if (document.referrer) {
    try {
      if (new URL(document.referrer).origin === location.origin) return;
    } catch {
      // Unreadable referrer: treat it as an arrival.
    }
  }

  var preferred = (navigator.languages && navigator.languages[0]) || navigator.language || '';
  var wantsItalian =
    stored === 'it' || (stored !== 'en' && preferred.toLowerCase().split('-')[0] === 'it');
  if (wantsItalian) location.replace('/it' + path + location.search + location.hash);
})();
