// Familiarisation (Braun and Clarke phase 1; Ritchie and Spencer stage 1;
// Elo and Kyngäs): read whole interviews before coding and note first
// ideas, without codes. Round 1 design, option A: one interview at a time,
// a memo per interview, a count of interviews read, and a choice of order.
// "A spread across groups" takes turns between the groups in the
// background columns, while the screen keeps the group names hidden.

export const ORDERS = Object.freeze({ FILE: 'file', SPREAD: 'spread' });

export class Familiarisation {
  // read: [personId] opened on this step. current: the interview open, or
  // null. order: one of ORDERS.
  constructor({ read = [], current = null, order = ORDERS.FILE } = {}) {
    this.read = new Set(read);
    this.current = current;
    this.order = order;
  }

  static fromJSON(json) { return new Familiarisation(json ?? {}); }

  open(personId) {
    this.current = personId;
    this.read.add(personId);
  }

  toJSON() { return { read: [...this.read], current: this.current, order: this.order }; }
}

// The interviews in the file's order: [{ personId, answers, group }],
// answers in file order. group: the background values, joined.
export function interviewsOf(answers) {
  const byPerson = new Map();
  for (const answer of answers) {
    if (!byPerson.has(answer.personId)) {
      const group = Object.values(answer.background ?? {}).join(' · ');
      byPerson.set(answer.personId, { personId: answer.personId, answers: [], group });
    }
    byPerson.get(answer.personId).answers.push(answer);
  }
  return [...byPerson.values()];
}

// The interviews in the chosen order. Spread: one from each group in
// turn, each group in file order, so the first interviews read cover the
// groups without the reader seeing which is which.
export function orderInterviews(interviews, order) {
  if (order !== ORDERS.SPREAD) return interviews;
  const groups = new Map();
  for (const interview of interviews) {
    if (!groups.has(interview.group)) groups.set(interview.group, []);
    groups.get(interview.group).push(interview);
  }
  const queues = [...groups.values()];
  const out = [];
  for (let round = 0; out.length < interviews.length; round += 1) {
    for (const queue of queues) if (queue[round]) out.push(queue[round]);
  }
  return out;
}
