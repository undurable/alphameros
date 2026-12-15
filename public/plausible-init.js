// Plausible (self-hosted, cookieless): queue calls until its script loads.
// A static file (not inline) so the Content Security Policy needs no hash for it.
window.plausible =
  window.plausible ||
  function (...args) {
    (window.plausible.q = window.plausible.q || []).push(args);
  };
window.plausible.init =
  window.plausible.init ||
  function (options) {
    window.plausible.o = options || {};
  };
window.plausible.init();
