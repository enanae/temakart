// Familiarisation (Braun and Clarke phase 1; Ritchie and Spencer stage 1;
// Elo and Kyngäs): read whole interviews before coding and note first
// ideas, without codes. Round 1 design, option A: one interview at a time,
// a memo per interview, a count of interviews read, and a choice of order.
// "A spread across groups" takes turns between the groups in the
// background columns, while the screen keeps the group names hidden.

// Short answers (Ane, 6 Dec 2026): with many students and a few short
// answers each, one interview at a time cuts the data into tiny pages.
// The same step can instead show every answer to one question on one
// page. LENGTH and SIMILAR order the answers to a question.
export const ORDERS = Object.freeze({ FILE: 'file', SPREAD: 'spread', LENGTH: 'length', SIMILAR: 'similar' });
export const MODES = Object.freeze({ INTERVIEW: 'interview', QUESTION: 'question' });

// When a student's whole interview is shorter than this many words (the
// median), reading by question is the default: a page per interview
// would hold only a few lines.
export const SHORT_INTERVIEW = 100;

export class Familiarisation {
  // read: [personId] opened on this step. current: the interview open, or
  // null. order: one of ORDERS. mode: one of MODES, or null to follow the
  // answers' length. question: the question open in question mode.
  // questionsRead: questions opened in question mode.
  constructor({ read = [], current = null, order = ORDERS.FILE, mode = null, question = null, questionsRead = [] } = {}) {
    this.read = new Set(read);
    this.current = current;
    this.order = order;
    this.mode = mode;
    this.question = question;
    this.questionsRead = new Set(questionsRead);
  }

  // The mode in use: the person's choice, else by question for short answers.
  // interviewWords: the median length of a whole interview in words.
  modeFor(interviewWords) {
    return this.mode ?? (interviewWords < SHORT_INTERVIEW ? MODES.QUESTION : MODES.INTERVIEW);
  }

  openQuestion(question) {
    this.question = question;
    this.questionsRead.add(question);
  }

  static fromJSON(json) { return new Familiarisation(json ?? {}); }

  open(personId) {
    this.current = personId;
    this.read.add(personId);
  }

  toJSON() { return { read: [...this.read], current: this.current, order: this.order, mode: this.mode, question: this.question, questionsRead: [...this.questionsRead] }; }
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
  return spread(interviews);
}

function spread(items) {
  const interviews = items;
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

// The answers to one question in the chosen order. answers: [{ id, text,
// group }] in file order. vectorOf(id): the answer's embedding, or null
// before the similar answers are ready (then SIMILAR keeps file order).
export function orderAnswers(answers, order, vectorOf = () => null) {
  if (order === ORDERS.SPREAD) return spread(answers);
  if (order === ORDERS.LENGTH) return [...answers].sort((a, b) => words(a.text) - words(b.text));
  if (order === ORDERS.SIMILAR) return similarChain(answers, vectorOf);
  return answers;
}

const words = (text) => (String(text).match(/[\p{L}\p{N}]+/gu) ?? []).length;

// Nearest-neighbour chain: each answer is followed by the unread one most
// like it, so answers with the same content sit together and a change of
// content shows as a change of subject on the page.
function similarChain(answers, vectorOf) {
  const vectors = answers.map((a) => vectorOf(a.id));
  if (vectors.some((v) => !v)) return answers;
  const dot = (x, y) => { let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * y[i]; return s; };
  const left = new Set(answers.map((_, i) => i));
  const out = [];
  let at = 0;
  while (left.size) {
    left.delete(at);
    out.push(answers[at]);
    let best = null;
    for (const j of left) if (best === null || dot(vectors[at], vectors[j]) > dot(vectors[at], vectors[best])) best = j;
    if (best === null) break;
    at = best;
  }
  return out;
}
