// Pairs of codes that were compared and both kept (backlog 17.2 and 17.3, 28
// Dec 2026). Merging was the only outcome of a comparison that left a trace,
// so nobody could tell which codes had been held against each other. A
// pair kept stays a record of a judgement; it never blocks a later merge.
import { sameName } from './names.js';

export class KeptBoth {
  // pairs: [{ codes: [a, b], at }], at the time in milliseconds
  constructor(pairs = []) {
    this.pairs = pairs.map(({ codes, at }) => ({ codes: [...codes], at }));
  }

  of(one, other) {
    return this.pairs.find(({ codes: [a, b] }) => (sameName(a, one) && sameName(b, other)) || (sameName(a, other) && sameName(b, one))) ?? null;
  }

  add(one, other, at = Date.now()) {
    const known = this.of(one, other);
    if (known) known.at = at;
    else this.pairs.push({ codes: [one, other], at });
  }

  // The codes one code was compared with.
  with(code) {
    return this.pairs.filter(({ codes }) => codes.some((c) => sameName(c, code))).map(({ codes }) => codes.find((c) => !sameName(c, code)));
  }

  rename(old, name) {
    for (const pair of this.pairs) pair.codes = pair.codes.map((c) => (sameName(c, old) ? name : c));
  }

  // A merged code holds other answers than the one that was compared.
  forget(code) { this.pairs = this.pairs.filter(({ codes }) => !codes.some((c) => sameName(c, code))); }

  toJSON() { return this.pairs; }
}
