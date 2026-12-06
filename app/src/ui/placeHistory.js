// The browser's Back and Forward buttons (and the iPhone's edge swipe)
// move between the places a person opened in temakart: the start page,
// each step, the Project overview, the Memos page, the method screen and
// Computer tools. Before this, Back left the app (look and feel review,
// 6 Dec). The address stays the same: the data lives in this browser, so
// a link to a step could not open it anywhere else.
//
// Each place is recorded with a key and a function that opens it again.
// Drawing the same place again adds no entry. Going back runs the
// place's function; a place from a file that is no longer open (or from
// before a reload) opens the start page, where saved work can be continued.

export class PlaceHistory {
  constructor({ history = globalThis.history, target = globalThis } = {}) {
    this.history = history;
    this.places = new Map(); // key -> { file, open }
    this.file = 0; // which opened file the places belong to
    this.restoring = false;
    this.fallback = null; // opens the start page
    target.addEventListener('popstate', (event) => this.back(event.state?.place));
  }

  // A new file was opened: its places are new ones.
  newFile(file) { this.file = file; }

  // The page with the start screen, for places that cannot be opened again.
  startPage(open) { this.fallback = open; }

  // Records the place now on screen. The first place replaces the entry
  // the page was loaded with, so Back from it leaves the app as usual.
  record(key, open) {
    if (this.restoring) return;
    const place = `${this.file}:${key}`;
    this.places.set(place, { file: this.file, open });
    if (this.history.state?.place === place) return;
    if (this.history.state?.place) this.history.pushState({ place }, '');
    else this.history.replaceState({ place }, '');
  }

  back(place) {
    if (!place) return;
    const known = this.places.get(place);
    const open = known && known.file === this.file ? known.open : this.fallback;
    if (!open) return;
    this.restoring = true;
    try { open(); } finally { this.restoring = false; }
    // The place opened may differ from the one asked for (the start page
    // instead of an old step): the entry then names what is on screen.
    if (!known || known.file !== this.file) this.history.replaceState({ place: `${this.file}:start` }, '');
  }
}
