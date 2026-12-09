// The browser tab's title follows what is on screen, so a person with many
// tabs open can find temakart and see where they are: "Codebook · temakart".
// It names only the view, never the file or any answer, because tab titles
// end up in browser history and synced tabs.

const APP_NAME = 'temakart';

// view: the selected tab's label, or the screen's heading; null on the start screen.
export function tabTitle(view) {
  const name = view?.replace(/\s+/g, ' ').trim();
  return name ? `${name} · ${APP_NAME}` : APP_NAME;
}

function viewOn(screen) {
  if (screen.querySelector('.start')) return null;
  const tab = screen.querySelector('.tab[aria-selected="true"]');
  // The project overview and the Memos page hide the step's heading and have their own.
  return (tab ?? screen.querySelector(':is(.atHome, .offRoute) .homeTitle') ?? screen.querySelector('h1'))?.textContent ?? null;
}

// Design round 74 (Lane D, sound): the app makes no sound. When the
// computer finishes reading while the tab is in the background, the tab's
// title starts with "Ready" until the person comes back to it: the cue a
// chime would give, without sound, permission or anything said about the data.
const READY = 'Ready';
let away = false;
let refresh = () => {};
export function readyWhileAway(doc = document) {
  if (!doc.hidden) return;
  away = true;
  refresh();
}
export const titleFor = (view, ready = away) => (ready ? `${READY} · ${tabTitle(view)}` : tabTitle(view));

// Keeps document.title in step with the screen as it is redrawn.
export function followScreen(screen) {
  const update = () => {
    const title = titleFor(viewOn(screen));
    if (document.title !== title) document.title = title;
  };
  refresh = update;
  document.addEventListener('visibilitychange', () => { if (!document.hidden && away) { away = false; update(); } });
  new MutationObserver(update).observe(screen, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-selected'] });
  update();
}
