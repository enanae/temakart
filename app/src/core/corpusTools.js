// Epic C4: what each corpus tool shows, in the audit trail. The first use
// of a tool records how it works and its settings; each later change of a
// setting is recorded too, so a reader of the trail can tell how a
// concordance, a keyword list or a frequency table was made.
import { CHANCE, MIN_STUDENTS } from './keyness.js';
import { STOP_WORDS_VERSION, FILLERS_VERSION } from './stopWords.js';
import { stopWordsOf } from './wordCounts.js';
import { COUNT_AS } from './wordList.js';
import { LEXICON_NAME } from './lemmas.js';
import { FIXES_VERSION } from './lexiconFixes.js';

export const CORPUS = Object.freeze({ about: 'corpus' });
export const MAX_MIN_STUDENTS = 50;

// The settings saved with the project. used: the tools opened so far.
export function corpusSettingsOf({ keyMinStudents = MIN_STUDENTS, useStopWords = true, leaveOutFillers = false, used = [] } = {}) {
  return { keyMinStudents, useStopWords, leaveOutFillers, used: [...used] };
}

// The stop words as the project uses them: the shipped list, the spoken
// fillers when ticked, and the person's own changes.
export const stopWordsFor = (project) => stopWordsOf(project.stopWordChanges, { fillers: project.corpusTools.leaveOutFillers });
const fillersPart = (project) => (project.corpusTools.leaveOutFillers ? `, and a list of spoken fillers of ${FILLERS_VERSION}` : '');

// A word the person typed or picked, as the trail names it. A word that
// may identify a student is never named.
export const wordInTrail = (word, named) => (named ? `“${word}”` : 'a word');

function stopWordLine(project) {
  const { added, removed } = project.stopWordChanges;
  const size = stopWordsFor(project).size;
  const changes = added.length || removed.length ? `, with ${added.length} added and ${removed.length} removed by you` : '';
  return `stop words left out (list of ${STOP_WORDS_VERSION}${fillersPart(project)}, ${size} words${changes})`;
}

// Design round 63: how words are counted, in the trail and the draft.
const joined = (project) => project.countWordsAs === COUNT_AS.LEMMAS;
export function formsRule(project) {
  if (!joined(project)) return 'each word counted as written';
  const own = project.separatedForms.length + Object.keys(project.pickedReadings).length;
  return `all forms of a word counted together (lemmatisation with ${LEXICON_NAME}, with corrections of ${FIXES_VERSION}; a form with two readings left as written unless the word before settles it${own ? `; ${own} ${own === 1 ? 'form' : 'forms'} counted as I chose` : ''}; compounds counted as words of their own)`;
}

const NOTES = {
  concordance: (project) => `Used the concordance (keyword in context): every use of a word with the words around it, found as a whole word, ${joined(project) ? 'with its other forms, ' : ''}and any forms you add (a * matches any letters). It searches the answers as shown, with placeholders.`,
  keyness: (project) => `Used keywords (keyness): each word in a group against the same word in all other groups. Log-likelihood (G², Dunning 1993) with a cut-off of ${CHANCE} (p < 0.05); “times more often” from the log ratio (Hardie 2014); words used by fewer than ${project.corpusTools.keyMinStudents} students left out. Placeholders are not counted.`,
  counts: (project) => `Used word frequencies: ${formsRule(project)}, with frequency and students for each group; ${project.corpusTools.useStopWords ? stopWordLine(project) : 'stop words counted'}. Placeholders are not counted.`,
};

export const TOOLS = Object.freeze(Object.keys(NOTES));

export function toolNote(tool, project) { return NOTES[tool](project); }

// Epic C5: one line for the report's method choices, naming the corpus
// tools that were used and their settings; '' when none was.
export function corpusLine(project) {
  const { used, keyMinStudents, useStopWords } = project.corpusTools;
  const parts = [];
  const stop = stopWordsFor(project).size;
  if (used.includes('counts')) parts.push(useStopWords ? `word frequencies, leaving out a stop-word list of ${STOP_WORDS_VERSION}${fillersPart(project)} (${stop} words with my changes)` : 'word frequencies, with every word counted');
  if (used.includes('concordance')) parts.push('the concordance (keyword in context)');
  if (used.includes('keyness')) parts.push(`keywords by keyness (log-likelihood with a cut-off of ${CHANCE}, and log ratio; words used by fewer than ${keyMinStudents} students left out)`);
  if (!parts.length) return '';
  const list = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
  return `The corpus tools used were ${list}, with ${formsRule(project)}. Placeholders from de-identification were not counted.`;
}
