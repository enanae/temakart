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
// Design round 18 (round 8, problem 4): SIMILAR folds the answers into
// clusters, so one question gives an overview instead of a long list.
import { kmeans } from './clustering.js';
import { HELPS } from './methods.js';
export const ORDERS = Object.freeze({ FILE: 'file', SPREAD: 'spread', LENGTH: 'length', SIMILAR: 'similar' });
export const MODES = Object.freeze({ INTERVIEW: 'interview', QUESTION: 'question' });

// When a student's whole interview is shorter than this many words (the
// median), reading by question is the default: a page per interview
// would hold only a few lines.
export const SHORT_INTERVIEW = 100;

export class Familiarisation {
  // read: [personId] opened on this step. current: the interview open, or
  // null. order: one of ORDERS, or null to follow the method's computer
  // help (see orderIn). mode: one of MODES, or null to follow the
  // answers' length. question: the question open in question mode.
  // questionsRead: questions opened in question mode. groupsRead: per
  // question and order, the groups (clusters, or runs of GROUP_SIZE
  // answers) the person has finished, kept for when they come back.
  // seen: [answerId] shown on this step, in either mode. Round 16 cause A
  // (one count, one place): every count of this step comes from it, so
  // the reader and the list of steps cannot disagree, and switching
  // between reading by student and by question keeps what was read.
  constructor({ read = [], current = null, order = null, mode = null, question = null, questionsRead = [], groupsRead = {}, seen = [] } = {}) {
    this.read = new Set(read);
    this.seen = new Set(seen);
    this.current = current;
    this.order = order;
    this.mode = mode;
    this.question = question;
    this.questionsRead = new Set(questionsRead);
    this.groupsRead = Object.fromEntries(Object.entries(groupsRead).map(([k, v]) => [k, new Set(v)]));
  }

  // The groups finished in one question read in one order.
  groupsReadIn(question, order) { return this.groupsRead[groupKey(question, order)] ?? new Set(); }

  finishGroup(question, order, n, answerIds = []) {
    const key = groupKey(question, order);
    (this.groupsRead[key] ??= new Set()).add(n);
    this.markSeen(answerIds);
  }

  markSeen(answerIds) {
    for (const id of answerIds) this.seen.add(id);
  }

  // Projects saved before cause A kept only the students opened: their
  // answers count as shown. answers: every answer of the file.
  carryOver(answers) {
    if (!this.read.size) return;
    for (const answer of answers) if (this.read.has(answer.personId)) this.seen.add(answer.id);
  }

  // The mode in use: the person's choice, else by question for short answers.
  // interviewWords: the median length of a whole interview in words.
  modeFor(interviewWords) {
    return this.mode ?? (interviewWords < SHORT_INTERVIEW ? MODES.QUESTION : MODES.INTERVIEW);
  }

  // The order in use: the person's choice, else clusters of similar
  // answers where the computer helps while reading, else file order.
  orderIn(help) {
    return this.order ?? (help === HELPS.WHILE ? ORDERS.SIMILAR : ORDERS.FILE);
  }

  openQuestion(question) {
    this.question = question;
    this.questionsRead.add(question);
  }

  static fromJSON(json) { return new Familiarisation(json ?? {}); }

  // answerIds: the student's answers, now shown whole.
  open(personId, answerIds = []) {
    this.current = personId;
    this.read.add(personId);
    this.markSeen(answerIds);
  }

  toJSON() { return { read: [...this.read], current: this.current, order: this.order, mode: this.mode, question: this.question, questionsRead: [...this.questionsRead], seen: [...this.seen], groupsRead: Object.fromEntries(Object.entries(this.groupsRead).map(([k, v]) => [k, [...v]])) }; }
}

// How far reading is, in the unit of the mode in use: whole students when
// reading one student at a time, answers when reading by question. The
// one count the reader, the list of steps and its ring all show.
// answers: the answers in reach (the first sample while there is one).
// read: the set of answers read anywhere (Project.readIds); fam.seen alone
// when not given.
export function readingProgress(fam, answers, mode, read = fam.seen) {
  if (mode === MODES.INTERVIEW) {
    const whole = new Map();
    for (const a of answers) whole.set(a.personId, (whole.get(a.personId) ?? true) && read.has(a.id));
    return { done: [...whole.values()].filter(Boolean).length, of: whole.size, unit: 'student' };
  }
  return { done: answers.filter((a) => read.has(a.id)).length, of: answers.length, unit: 'answer' };
}

const groupKey = (question, order) => `${order}\u0000${question}`;

// Design round 24 (one shape for long lists): a list read through is cut
// into groups the reader finishes one at a time. Without clusters, the
// answers in the chosen order come in runs of this many.
export const GROUP_SIZE = 20;

// Runs of GROUP_SIZE over count items: [{ indexes }].
export function runsOf(count, size = GROUP_SIZE) {
  const runs = [];
  for (let start = 0; start < count; start += size) {
    runs.push({ indexes: Array.from({ length: Math.min(size, count - start) }, (_, i) => start + i) });
  }
  return runs;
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
  if (order === ORDERS.SIMILAR) {
    const clusters = clustersOf(answers, vectorOf);
    return clusters ? clusters.flatMap((c) => c.indexes.map((i) => answers[i])) : answers;
  }
  return answers;
}

const words = (text) => (String(text).match(/[\p{L}\p{N}]+/gu) ?? []).length;

export const MIN_CLUSTERED = 12; // fewer answers than this are shown as a list
const MAX_CLUSTERS = 8;
const CLUSTER_SEED = 18;

// The answers to one question in clusters (k-means on their embeddings
// with a fixed seed, so everyone sees the same clusters; average linkage
// was tried and gave one cluster of nearly everything plus a few tiny
// ones on short survey answers). Between 2 and 8 clusters, about one per 15 answers,
// largest first; in each, answers from most to least typical (closest to
// the cluster's mean first). Returns [{ indexes }] into answers, or null
// before the similar answers are ready or for too few answers to cluster.
export function clustersOf(answers, vectorOf) {
  const vectors = answers.map((a) => vectorOf(a.id));
  if (answers.length < MIN_CLUSTERED || vectors.some((v) => !v)) return null;
  const k = Math.max(2, Math.min(MAX_CLUSTERS, Math.round(answers.length / 15)));
  const labels = kmeans(vectors, k, CLUSTER_SEED);
  const groups = new Map();
  labels.forEach((label, i) => { if (!groups.has(label)) groups.set(label, []); groups.get(label).push(i); });
  const dot = (x, y) => { let sum = 0; for (let d = 0; d < x.length; d++) sum += x[d] * y[d]; return sum; };
  return [...groups.values()]
    .map((indexes) => {
      const mean = new Float32Array(vectors[0].length);
      for (const i of indexes) vectors[i].forEach((x, d) => { mean[d] += x; });
      const closeness = new Map(indexes.map((i) => [i, dot(vectors[i], mean)]));
      return { indexes: [...indexes].sort((a, b) => closeness.get(b) - closeness.get(a) || a - b) };
    })
    .sort((a, b) => b.indexes.length - a.indexes.length || a.indexes[0] - b.indexes[0]);
}
