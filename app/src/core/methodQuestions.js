// Epic H3: three plain questions that name a method, for "I'm not sure".
// Each answer carries the field's own term, so the person learns the name
// to use in their method section.
import { HELPS, methodById } from './methods.js';

export const QUESTIONS = Object.freeze([
  {
    id: 'source', text: 'Where do your codes come from?',
    answers: [
      { id: 'inductive', text: 'From reading the answers', term: 'inductive' },
      { id: 'deductive', text: 'From a codebook, a theory or chosen words', term: 'deductive' },
      { id: 'combined', text: 'Partly from a codebook, partly from the answers', term: 'combined' },
    ],
  },
  {
    id: 'end', text: 'What do you want to end with?',
    answers: [
      { id: 'categories', text: 'Categories that describe what is said', term: 'manifest or latent content' },
      { id: 'themes', text: 'Themes that tell a story about the data', term: 'themes' },
      { id: 'theory', text: 'An explanation of a process', term: 'grounded theory' },
      { id: 'ways', text: 'The different ways people see something', term: 'conceptions, outcome space' },
      { id: 'counts', text: 'Counts and tables', term: 'frequencies, intercoder reliability' },
      { id: 'matrix', text: 'A table of people by themes, with summaries', term: 'framework matrix' },
      { id: 'surprise', text: 'New ideas from what a theory does not explain', term: 'abduction' },
    ],
  },
  {
    id: 'help', text: 'When should the computer help?',
    answers: [
      { id: HELPS.WHILE, text: 'While I read: show similar answers', term: 'computer-assisted coding' },
      { id: HELPS.AFTER, text: 'After I have coded: let me read alone first', term: 'coding blind, reflexivity' },
      { id: HELPS.WORDS, text: 'Start from words and counts', term: 'keyword in context, word frequencies' },
    ],
  },
]);

// [method, a method that is also close], by where codes come from and the
// end result.
const MATCH = {
  inductive: { categories: ['qca', 'ta'], themes: ['ta', 'qca'], theory: ['gt', 'abd'], ways: ['phen', 'qca'], counts: ['qca', 'sum'], matrix: ['fw', 'ta'], surprise: ['abd', 'gt'] },
  deductive: { categories: ['dca', 'hyb'], themes: ['ta', 'dca'], theory: ['abd', 'gt'], ways: ['dca', 'phen'], counts: ['quant', 'sum'], matrix: ['fw', 'dca'], surprise: ['abd', 'dca'] },
  combined: { categories: ['hyb', 'qca'], themes: ['hyb', 'ta'], theory: ['abd', 'gt'], ways: ['phen', 'hyb'], counts: ['quant', 'hyb'], matrix: ['fw', 'hyb'], surprise: ['abd', 'hyb'] },
};

// Started from words and ending in counts: summative content analysis.
const WORDS_FIRST = ['sum', 'quant'];

const answerOf = (questionId, answerId) => QUESTIONS.find((q) => q.id === questionId).answers.find((a) => a.id === answerId);
const lowerFirst = (text) => text.charAt(0).toLocaleLowerCase() + text.slice(1);

// Thematic analysis has kinds that differ in exactly what was asked: with a
// codebook or computer suggestions, the codebook kind; otherwise reflexive.
function kindFor(methodId, { source, help }) {
  if (methodId !== 'ta') return null;
  return source === 'inductive' && help === HELPS.AFTER ? 'reflexive' : 'codebook';
}

// answers: { source, end, help }. Returns { method, kind, help, why, close }.
export function suggestMethod(answers) {
  const { source, end, help } = answers;
  const [methodId, closeId] = help === HELPS.WORDS && end === 'counts' ? WORDS_FIRST : MATCH[source][end];
  const method = methodById(methodId);
  const why = `Your codes come ${lowerFirst(answerOf('source', source).text)}, and you want to end with ${lowerFirst(answerOf('end', end).text)}: ${method.name.toLocaleLowerCase()} is built for that.`;
  return { method: methodId, kind: kindFor(methodId, answers), help, why, close: closeId };
}

// Skipping the questions starts here.
export const SKIPPED = Object.freeze({ method: 'qca', kind: null, help: null });
