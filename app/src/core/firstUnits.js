// Which paragraphs are read before the rest (plan 4 week 5). While a first
// sample is coded, the similar answers come from the sample only (week 4), so
// once the sample's paragraphs have embeddings the list is final, long
// before the whole file is done. The method, and with it the sample, may be
// chosen after the reading began, so the choice can change at any time.
import { batchWork } from '../embed/batches.js';

// Most batches that hold a sample paragraph hold three others of the same
// length, so the work to reach it is about that of four such texts.
const workToReach = (text) => batchWork([text, text, text, text]);

export class FirstUnits {
  constructor() {
    this.units = null; // a Set of indexes in the corpus, or null for no order
    this.onChange = () => {};
  }

  set(units) {
    this.units = units?.size ? units : null;
    this.onChange();
  }

  // The share of their work done, or null when nothing goes first.
  // found(i): whether paragraph i has its embedding.
  share(texts, found) {
    if (!this.units) return null;
    let done = 0;
    let all = 0;
    for (const i of this.units) {
      const work = workToReach(texts[i]);
      all += work;
      if (found(i)) done += work;
    }
    return done / all;
  }
}
