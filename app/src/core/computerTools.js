// Epic H7: the settings behind the Computer tools screen, kept with the
// project so that a technical user can describe and repeat the analysis.
//
//   unit  what the computer tools group and count: whole answers or
//         paragraphs (sentences are not built; the screen says so)
//   seed  the random seed for every computer tool that draws random numbers
//         (clustering, topic models, their stability checks)
//   model the embedding model the file was last read with, and its version
//         (a fingerprint of the model file), so a change shows in the trail
//
// The embedding model itself is chosen per browser (embed/modelChoice.js),
// because it is a download kept on this computer. What each project was
// read with is written here and in the audit trail.

import { keptRunOf, stayedOf } from './groupRuns.js';
import { patternsOf } from './patterns.js';

export const COMPUTER = Object.freeze({ about: 'computer' });

export const COMPUTER_UNITS = Object.freeze({ ANSWER: 'answer', PARAGRAPH: 'paragraph' });
export const DEFAULT_SEED = 42;
const MAX_SEED = 2 ** 31 - 1;

export function computerSettingsOf(json = {}) {
  const unit = Object.values(COMPUTER_UNITS).includes(json.unit) ? json.unit : COMPUTER_UNITS.ANSWER;
  return {
    unit,
    seed: cleanSeed(json.seed) ?? DEFAULT_SEED,
    model: json.model ? { id: json.model.id, version: json.model.version } : null,
    // Design round 30: the clusters or topics shown, with the groups read.
    groups: keptRunOf(json.groups),
    // Design round 31: clusters or topics the person named (core/patterns.js).
    patterns: patternsOf(json.patterns),
  };
}

// A whole number from 0 to 2^31 - 1, or null when it is not one.
export function cleanSeed(value) {
  if (typeof value === 'string' && !/^\s*\d+\s*$/.test(value)) return null;
  const n = typeof value === 'string' ? Number(value.trim()) : value;
  return Number.isInteger(n) && n >= 0 && n <= MAX_SEED ? n : null;
}

// The short version people can compare: the first 12 characters of the
// model file's SHA-256.
export const modelVersion = (sha256) => (sha256 ? sha256.slice(0, 12) : 'unknown');

export const unitName = (unit) => (unit === COMPUTER_UNITS.PARAGRAPH ? 'paragraphs' : 'whole answers');

// The trail line for a reading: written when a project is first read with
// a model, and again when the model or its version changes.
export function modelTrailLine({ id, version }, previous, texts) {
  const what = `${id} (version ${version})`;
  const count = `${texts.toLocaleString('en-GB')} ${texts === 1 ? 'paragraph' : 'paragraphs'}`;
  return previous
    ? `Embedding model changed from ${previous.id} (version ${previous.version}) to ${what}; found the similar answers for ${count} again`
    : `Embedding model: ${what}, embedded ${count}`;
}

export const isModelTrailLine = (text) => /^Embedding model(:| changed from) /.test(text);

// settings: computerSettingsOf; history: ProjectHistory. Returns true when
// a line was written.
export function noteModel(settings, history, model, texts) {
  const was = settings.model;
  if (was && was.id === model.id && was.version === model.version) return false;
  history.add(modelTrailLine(model, was, texts), COMPUTER);
  settings.model = { id: model.id, version: model.version };
  return true;
}

export function setUnit(settings, history, unit) {
  if (!Object.values(COMPUTER_UNITS).includes(unit) || unit === settings.unit) return false;
  settings.unit = unit;
  history.add(`Computational tools: unit of analysis set to ${unitName(unit)}`, COMPUTER);
  return true;
}

export function setSeed(settings, history, value) {
  const seed = cleanSeed(value);
  if (seed === null || seed === settings.seed) return false;
  const before = settings.seed;
  settings.seed = seed;
  history.add(`Computational tools: random seed set to ${seed} (was ${before})`, COMPUTER);
  return true;
}

// ---------- epic H8 and H9: runs and codes from them ----------

export const CLUSTER_NAMES = Object.freeze({
  kmeans: 'k-means',
  agglomerative: 'agglomerative clustering (average linkage)',
  hdbscan: 'BERTopic-style clustering (UMAP to 5 dimensions, then HDBSCAN)',
});

// run: { settings: { method, k, seed }, unit, model: { id, version },
// groups, check: { by, ari, same } }.
// Design round 31: a run can keep to the answers to one question.
const toQuestion = (questionLabel) => (questionLabel ? ` to ${questionLabel}` : '');

export function settingsOfRun({ settings, unit, model, questionLabel = null }) {
  const k = settings.method === 'hdbscan' ? '' : `, k = ${settings.k}`;
  const seed = settings.method === 'agglomerative' ? '' : `, seed ${settings.seed}`;
  return `${CLUSTER_NAMES[settings.method]}${k}, ${unitName(unit)}${toQuestion(questionLabel)}${seed}, embeddings of ${model.id} (version ${model.version})`;
}

// The stability check in plain words, beside the number.
// Design round 42: ", and 126 of 200 answers stayed in the same cluster".
function answersStayed(run, noun = 'cluster') {
  const s = run.labels ? stayedOf(run) : null;
  const unit = run.unit === 'paragraph' ? 'paragraphs' : 'answers';
  return s ? `, and ${s.stayed.toLocaleString('en-GB')} of ${s.total.toLocaleString('en-GB')} ${unit} stayed in the same ${noun}` : '';
}

export function stabilityWords({ groups, labels, check, unit }) {
  const how = check.by === 'seed' ? 'Running again with another seed' : 'Running again without a random tenth of the items';
  const ari = check.ari.toFixed(2);
  return `${how}, ${check.same} of ${groups.length} clusters stayed mostly the same${answersStayed({ labels, check, unit })} (adjusted Rand index ${ari}).`;
}

export function noteSweep(history, line) {
  history.add(line, COMPUTER);
}

export function noteClusterRun(history, run, outside) {
  const none = outside ? `, ${outside.toLocaleString('en-GB')} in no cluster` : '';
  history.add(`Clustering: ${settingsOfRun(run)}: ${run.groups.length} clusters${none}. ${stabilityWords(run)}`, COMPUTER);
}

// "Make a code from this": starts a code from a cluster or topic. The code
// card says where it came from. Returns the code as spelled in the project.
export function startCodeFrom(project, name, origin) {
  const typed = name.trim();
  if (!typed) throw new Error('Type a name for the code first.');
  const code = project.findCode(typed) ?? typed;
  if (!project.codeCards.of(code).origin) project.codeCards.set(code, 'origin', origin);
  project.history.add(project.words`Started the code “${code}” from a computer suggestion: ${origin}`, COMPUTER);
  return code;
}

// After the person went through the suggested answers.
export function noteSuggestionsDecided(history, code, accepted, rejected) {
  history.add(`Code “${code}” from a computer suggestion: applied it to ${accepted} ${accepted === 1 ? 'answer' : 'answers'}, said “not this” to ${rejected}`, COMPUTER);
}

export const TOPIC_NAMES = Object.freeze({
  lda: 'LDA (latent Dirichlet allocation)',
  nmf: 'NMF (non-negative matrix factorisation of TF-IDF)',
  gsdmm: 'GSDMM (Dirichlet multinomial mixture for short texts)',
});

export function settingsOfTopicRun({ settings, unit, questionLabel = null }) {
  const k = settings.method === 'gsdmm' ? `at most ${settings.k} topics` : `${settings.k} topics`;
  return `${TOPIC_NAMES[settings.method]}, ${k}, ${unitName(unit)}${toQuestion(questionLabel)}, seed ${settings.seed}`;
}

export function topicStabilityWords({ groups, labels, check, unit }) {
  return `Running again with another seed, ${check.same} of ${groups.length} topics stayed mostly the same${answersStayed({ labels, check, unit }, 'topic')} (adjusted Rand index ${check.ari.toFixed(2)}).`;
}

export function noteTopicRun(history, run, outside) {
  const none = outside ? `, ${outside.toLocaleString('en-GB')} with no main topic` : '';
  history.add(`Topic model: ${settingsOfTopicRun(run)}: ${run.groups.length} topics${none}. ${topicStabilityWords(run)}`, COMPUTER);
}

export function notePairs(history, kind, found) {
  const what = kind === 'collocations' ? 'Collocations (log-Dice, words within 3 of each other in a paragraph)' : 'Word co-occurrence (log-Dice, words in the same text)';
  history.add(`${what}: ${found.toLocaleString('en-GB')} pairs seen 3 times or more, by 2 students or more; stop words left out`, COMPUTER);
}
