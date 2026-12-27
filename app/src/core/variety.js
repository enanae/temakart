// "Next most different" and "Variety seen": reading the range first.
// For every answer it keeps how close it is to the nearest answer already
// read. The next most different answer is the unread one furthest from
// everything read so far (farthest-first order).
import { dot } from './neighbours.js';

export class VarietyTracker {
  // vectors: one unit-length vector per answer. readIndexes: answers read.
  // similar: the similarity from which two answers look alike (closeness.js).
  constructor(vectors, readIndexes, similar) {
    this.vectors = vectors;
    this.similar = similar;
    this.nearestRead = new Float32Array(vectors.length).fill(-1);
    this.read = new Set();
    for (const i of readIndexes) this.markRead(i);
  }

  markRead(i) {
    if (this.read.has(i)) return;
    this.read.add(i);
    const v = this.vectors[i];
    for (let j = 0; j < this.vectors.length; j++) {
      const similarity = dot(v, this.vectors[j]);
      if (similarity > this.nearestRead[j]) this.nearestRead[j] = similarity;
    }
  }

  // The unread answer least like anything read, or null when all are read.
  // allowed(j): only these answers, such as one question's.
  mostDifferent(allowed = null) {
    let best = null;
    for (let j = 0; j < this.vectors.length; j++) {
      if (this.read.has(j) || (allowed && !allowed(j))) continue;
      if (best === null || this.nearestRead[j] < this.nearestRead[best]) best = j;
    }
    return best;
  }

  // Share of unread answers that look like one already read. 1 when every
  // answer has been read.
  likeSeen() {
    const unread = this.vectors.length - this.read.size;
    if (!unread) return 1;
    let like = 0;
    for (let j = 0; j < this.vectors.length; j++) {
      if (!this.read.has(j) && this.nearestRead[j] >= this.similar) like++;
    }
    return like / unread;
  }
}

// One line of plain words for the variety bar. Never a number or "done":
// it describes what reading on is likely to bring.
export function varietyWords(likeSeen, readCount) {
  if (readCount === 0) return 'nothing read yet';
  if (likeSeen >= 0.7) return 'most new answers now look like ones you have read';
  if (likeSeen >= 0.3) return 'some new answers still look unlike what you have read';
  return 'many new answers still look unlike anything you have read';
}
