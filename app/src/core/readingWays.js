// How each answer was first reached on the coding screen: by "Next most
// different" (maximum variation), by "Next in mixed order", or another way
// (going back, a link from a list). The new-codes curve (epic E1) says
// which reading order it was built from, because maximum variation brings
// new codes early. Kept by answer id only; no interview text.
export const WAYS = Object.freeze({ VARIATION: 'variation', MIXED: 'mixed', OTHER: 'other' });

export const WAY_NAMES = Object.freeze({
  [WAYS.VARIATION]: '“Next most different” (maximum variation)',
  [WAYS.MIXED]: '“Next in random order”',
  [WAYS.OTHER]: 'another way, such as from a list',
});

export class ReadingWays {
  // byAnswer: { answerId: way }
  constructor(byAnswer = {}) { this.byAnswer = { ...byAnswer }; }

  static fromJSON(json) { return new ReadingWays(json ?? {}); }

  // Only the first way an answer was reached counts.
  note(answerId, way) {
    if (!this.byAnswer[answerId]) this.byAnswer[answerId] = way;
  }

  wayOf(answerId) { return this.byAnswer[answerId] ?? null; }

  // { variation, mixed, other, unknown }: how many of these answers were
  // first reached each way; unknown for answers read before this was kept.
  countOf(answerIds) {
    const counts = { [WAYS.VARIATION]: 0, [WAYS.MIXED]: 0, [WAYS.OTHER]: 0, unknown: 0 };
    for (const id of answerIds) counts[this.wayOf(id) ?? 'unknown']++;
    return counts;
  }

  toJSON() { return this.byAnswer; }
}
