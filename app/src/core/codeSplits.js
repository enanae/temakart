// Which codes were made by splitting another one (backlog 18.1, 28 Dec 2026).
// Splitting a large code is two jobs: naming the ideas in it, for which a
// part of its answers is enough, and going through its answers once with all
// the new codes at hand, which any statement of how many needs (ten method
// experts; Gale et al. 2013). The second job has to know which codes belong
// together. Only names and answer ids are kept, never answer text.
import { sameName } from './names.js';

const holds = (names, name) => names.some((n) => sameName(n, name));

export class CodeSplits {
  // splits: [{ from: a code, into: [the codes split from it], coded: [the
  // answers that had the code when they got one of them] }]
  constructor(splits = []) {
    this.splits = splits.map((s) => ({ from: s.from, into: [...s.into], coded: [...s.coded] }));
  }

  of(code) { return this.splits.find((s) => sameName(s.from, code)) ?? null; }

  // The splits that made a code.
  thatMade(code) { return this.splits.filter((s) => holds(s.into, code)); }

  add(from, to, answerIds) {
    let split = this.of(from);
    if (!split) this.splits.push(split = { from, into: [], coded: [] });
    if (!holds(split.into, to)) split.into.push(to);
    split.coded = [...new Set([...split.coded, ...answerIds])];
  }

  rename(old, name) {
    for (const split of this.splits) {
      if (sameName(split.from, old)) split.from = name;
      split.into = split.into.map((n) => (sameName(n, old) ? name : n));
    }
  }

  // A code merged into another one is that one from now on; merged back into
  // the code it was split from, it is no longer a part of it.
  merge(source, target) {
    this.splits = this.splits.filter((s) => !sameName(s.from, source));
    for (const split of this.splits) {
      if (!holds(split.into, source)) continue;
      const others = split.into.filter((n) => !sameName(n, source));
      const joins = !sameName(target, split.from) && !holds(others, target);
      split.into = joins ? [...others, target] : others;
    }
    this.splits = this.splits.filter((s) => s.into.length);
  }

  toJSON() { return this.splits; }
}
