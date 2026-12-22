// "Remember this file on this computer", chosen after the file was opened
// (plan 5, week 5). A file that is opened again skips the check screen, and
// with it the question, so a person who did not tick it on the first day
// was never asked again. The choice stays theirs: it starts unticked, and
// nothing is kept before it is ticked.
export class KeepChoice {
  #follow = () => {};

  // offered: the person came back to a file that is not kept.
  constructor({ offered = false } = {}) {
    this.offered = offered;
    this.on = false;
  }

  // follow(on): what starts or stops keeping, set by findMeaning.
  follow(follow) { this.#follow = follow; }

  set(on) {
    if (on === this.on) return;
    this.on = on;
    this.#follow(on);
  }
}
