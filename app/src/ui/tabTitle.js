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

// Keeps document.title in step with the screen as it is redrawn.
export function followScreen(screen) {
  const update = () => {
    const title = tabTitle(viewOn(screen));
    if (document.title !== title) document.title = title;
  };
  new MutationObserver(update).observe(screen, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-selected'] });
  update();
}
