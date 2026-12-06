// Makes the page cross-origin isolated, so the embedding model can use
// several processor cores (see public/isolation-sw.js). The service worker
// adds the needed headers, but only to pages it already controls: on the
// first visit the page loads once without them, so it reloads itself once,
// as soon as the worker is ready, unless a file is already open: then
// this visit reads with one core and the next one with several.
//
// Where isolation cannot happen (a browser without service workers, a
// private window that blocks them, a page that is not on https or
// localhost), nothing changes: the model reads with one core, as before.

const RELOADED = 'temakart-isolation-reload';

// env: the browser's parts, replaceable in tests.
// atStart(): true while no file is open, so a reload loses nothing.
export function startIsolation({ win = globalThis.window, reload = () => win.location.reload(), atStart = () => true } = {}) {
  const workers = win?.navigator?.serviceWorker;
  if (win?.crossOriginIsolated || !win?.isSecureContext || !workers) return 'not needed';
  if (workers.controller) return 'controlled'; // headers come from the next load on
  if (win.sessionStorage?.getItem(RELOADED)) return 'gave up'; // reload once per tab, never in a loop
  workers.register('isolation-sw.js').then(() => workers.ready).then(() => {
    if (!atStart()) return;
    try { win.sessionStorage.setItem(RELOADED, '1'); } catch { return; } // without a mark, no reload
    reload();
  }, () => {}); // blocked: one core, as before
  return 'registering';
}
