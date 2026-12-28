// Everything the reading view needs about the loaded answers: the units
// and lookups at once, and, once the model has read them, their nearest
// neighbours. People can start reading before the meaning is ready.
import { SharedWords } from './sharedWords.js';
import { unusualUnits } from './unusual.js';
import { closenessLabel, scaleOf } from './closeness.js';

const LABEL_LENGTH = 60; // characters: a question named on one line beside an answer

function cutAtWord(text, length) {
  if (text.length <= length) return text;
  const cut = text.slice(0, length);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), length / 2)).trimEnd()} …`;
}

export class Corpus {
  // units: paragraph units. vectors: one per unit; neighbours: [[index,
  // similarity]] per unit. Both may come later, through addMeaning.
  // questionPrefix: shown before a question value ("Question 3"); empty for
  // a table made for people, whose prompts are words ("advantages").
  constructor({ units, questionTexts, vectors = null, neighbours = null, questionPrefix = 'Question ' }) {
    this.questionPrefix = questionPrefix;
    this.units = units;
    this.questionTexts = questionTexts;
    this.writtenIn = () => ''; // question -> what was asked, as the person wrote it (the project keeps it)
    this.severalQuestions = new Set(units.map((u) => u.question)).size > 1;
    this.indexById = new Map(units.map((u, i) => [u.id, i]));
    this.sharedWords = new SharedWords(units.map((u) => u.text));
    this.vectors = null;
    this.found = units.map(() => null); // each paragraph's embedding as it is found, before all are
    this.neighbours = units.map(() => []);
    this.unusual = [];
    this.scale = scaleOf(null); // of the model that reads the file, set before the first embedding
    if (vectors && neighbours) this.addMeaning(vectors, neighbours);
  }

  addMeaning(vectors, neighbours) {
    this.vectors = vectors;
    this.found = vectors;
    this.neighbours = neighbours;
    this.unusual = unusualUnits(this.units, neighbours);
  }

  get hasMeaning() { return this.vectors !== null; }

  // “Similar” and so on, on the scale of the model that read the file.
  closenessLabel(similarity) { return closenessLabel(similarity, this.scale); }

  get size() { return this.units.length; }

  unit(i) { return this.units[i]; }

  indexOf(id) { return this.indexById.get(id); }

  questionText(question) { return this.questionTexts.get(question) ?? ''; }

  // How a question is named on an answer's line: "Question 3", or "advantages".
  questionName(question) { return question ? `${this.questionPrefix}${question}` : ''; }

  // What was asked: as the person wrote it in, else the file's own wording
  // when that says more than the question's name.
  questionWording(question) {
    const written = this.writtenIn(question);
    if (written) return written;
    const text = String(this.questionText(question)).trim();
    return text && text !== this.questionName(question) ? text : '';
  }

  // The question beside an answer that stands away from it, in a list of
  // answers or as a quote: a short answer ("Don't know") says nothing without
  // it. Empty when the file has one question only.
  questionLabel(question) {
    if (!this.severalQuestions) return '';
    return cutAtWord(this.questionWording(question) || this.questionName(question), LABEL_LENGTH);
  }

  // The short name: "Q3" for numbered questions, else the value itself.
  questionShort(question) { return this.questionPrefix && /^\d+$/.test(String(question)) ? `Q${question}` : String(question ?? ''); }

  neighboursOf(i, { otherQuestionsOnly = false, count = 5 } = {}) {
    const own = this.units[i].question;
    return this.neighbours[i]
      .filter(([j]) => !otherQuestionsOnly || this.units[j].question !== own)
      .slice(0, count);
  }

  // Neighbour lists keyed by unit id, for theme proposals.
  neighboursById() {
    return new Map(this.units.map((u, i) => [u.id, this.neighbours[i].map(([j, s]) => [this.units[j].id, s])]));
  }

  personUnits(personId) {
    return this.units.map((u, i) => i).filter((i) => this.units[i].personId === personId);
  }
}
