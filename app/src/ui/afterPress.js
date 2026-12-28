// Work that redraws the screen when a field is left. Leaving it by pressing a
// button would take that button off the screen before the press is done, and
// the press would be lost; so the work waits until the press is over.
let pressing = false;

function watchPresses() {
  if (watchPresses.on) return;
  watchPresses.on = true;
  document.addEventListener('pointerdown', () => { pressing = true; }, true);
  for (const end of ['pointerup', 'pointercancel']) document.addEventListener(end, () => { pressing = false; }, true);
}

// Called while the screen is wired; returns the handler for the field.
export function afterPress(work) {
  watchPresses();
  return () => {
    if (!pressing) { work(); return; }
    document.addEventListener('pointerup', () => setTimeout(work), { once: true });
  };
}
