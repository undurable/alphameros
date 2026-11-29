// Apply the saved colour theme before first paint (see src/lib/theme.ts).
// A static file (not inline) so the Content Security Policy needs no hash for it.
try {
  var t = localStorage.getItem('alphameros-theme');
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
} catch {
  // Storage blocked: follow the system setting.
}
