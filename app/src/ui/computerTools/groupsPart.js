// Design round 30 (7 Dec 2026), part 1: the computer finds clusters or
// topics; the person reads them. One shape for both (they were two parts
// with their own choices and tables): a sentence that is the run's
// settings, each setting a control in it; one button that runs it; then
// the groups as a list you read one at a time, as in Familiarisation and
// every long list (design round 24). Each group shows its typical words,
// its most typical answers and two picked at random, and whether it stayed
// the same on a rerun. Nothing is named or coded by the computer.
//
// Left out on purpose (design round 30): "Make a code from this" (bulk
// coding from a computer group), the co-occurrence network (collocates are
// beside each word's concordance), the choice of map layout (the map is a
// picture beside the list) and the "None" choice.
import { $, $$, esc } from '../dom.js';
import { WAITS } from '../computerWait.js';
import { plural } from '../plural.js';
import { clusterWaysSvg, rerunSvg } from '../coding/helpDrawings.js';
import { renderAreaMap } from '../../map/areaMap.js';
import { adjustedRand } from '../../core/clustering.js';
import { typicalWordsOf } from '../../core/clusterWords.js';
import { stopWordsOf } from '../../core/wordCounts.js';
import { wordRule } from '../../core/wordList.js';
import { lexiconFor, lexiconWhenReady } from '../lexicon.js';
import { noteClusterRun, noteTopicRun, noteSweep, setSeed, setUnit, settingsOfRun, settingsOfTopicRun, COMPUTER_UNITS } from '../../core/computerTools.js';
import { GROUP_KINDS, SWEEP_KS, defaultSettings, runToKeep, shownGroups, typicalOrder, stableLine, stayedOf, readLine, hasNumber, sweepRow, mostStable, sweepTrailLine } from '../../core/groupRuns.js';
import { MODELS, chosenModel } from '../../embed/modelChoice.js';
import { modelPartHtml, wireModelPart } from './modelPart.js';
import { wireMemoBlocks, aboutOf } from '../memoBlock.js';
import { itemsFor, itemsOfQuestion } from './items.js';
import { nonAnswerIds, wholeUnit, UNIT_ROLES, REASONS } from '../../core/meaningUnits.js';
import { sameText } from '../../core/challenge.js';
import { carryPatterns, namePattern, patternOf } from '../../core/patterns.js';
import { runJob } from './workerJob.js';
import { groupHtml } from './groupView.js';
import { includedWords } from '../../core/included.js';

// Design round 32 (focus group, 7 Dec 2026): each method says what it does
// to your answers first, its established name in brackets (terminology
// rule 3). The names alone told 1 to 3 of 9 people what would happen.
// Agglomerative clustering (average linkage) is no longer offered: on the
// test file it put 160 to 195 of 200 answers in one cluster and was still
// reported as the most stable. Runs made with it before still show.
const METHODS = {
  [GROUP_KINDS.CLUSTER]: [['kmeans', 'Every answer in a cluster (k-means)'], ['hdbscan', 'Clear clusters only; the rest in no cluster (HDBSCAN, as in BERTopic)']],
  [GROUP_KINDS.TOPIC]: [['gsdmm', 'One topic per answer, for short answers (GSDMM)'], ['lda', 'Several topics per answer, for long texts (LDA)'], ['nmf', 'Several topics per answer, from word weights (NMF)']],
};
// The established name alone, for the status line and the screen reader.
const SHORT = { kmeans: 'k-means', hdbscan: 'HDBSCAN', gsdmm: 'GSDMM', lda: 'LDA', nmf: 'NMF', agglomerative: 'agglomerative clustering' };
const NOUN = { [GROUP_KINDS.CLUSTER]: 'cluster', [GROUP_KINDS.TOPIC]: 'topic' };
const MAX_K = 30;
const BEST = 'best';

const HELP = {
  cluster: 'Same answers, two ways: k-means puts every answer in one of k clusters, also answers that fit none well; HDBSCAN (as in BERTopic) finds the number itself and leaves loose answers out. Read those on purpose: they may be the rare views.',
  topic: 'Topic models count words: no embedding model, and they miss ideas said in other words. GSDMM: one topic per answer, for short texts (Yin and Wang 2014). LDA and NMF: for longer texts that mix topics; on short answers their topics often follow one common word.',
  number: 'A rerun is the same settings with the next random seed. A cluster is stable when it and its match share at least half their answers; Moved on a rerun lists the answers that changed. The adjusted Rand index compares the whole run with its rerun: 1 the same, 0 chance (Hubert and Arabie 1985); it is in the audit trail. Stable means found again, not true.',
  read: 'Most typical: closest to the middle of the cluster, or most of the topic’s top words. Two random answers, picked with the seed, show more than the best examples. A cluster or topic that changed on a rerun comes last.',
  map: 'The map is a picture: distances on it are approximate (UMAP), and how big a clump looks says nothing about how many answers it holds.',
};

// This visit's state per file: the kind and settings picked, the runs made
// in this visit (to compare), the group open, running or failed.
const visits = new Map();
// The questions in the file, in order; one question gives none to choose.
function questionsOf(corpus) {
  const questions = [...new Set((corpus?.units ?? []).map((u) => u.question))];
  return questions.length > 1 ? questions : [];
}

function visitOf(fileName, project, medianWords, options = {}) {
  if (!visits.has(fileName)) {
    const kept = project.computerTools.groups;
    const kind = kept?.kind ?? GROUP_KINDS.CLUSTER;
    const settings = {
      [GROUP_KINDS.CLUSTER]: defaultSettings(GROUP_KINDS.CLUSTER, medianWords),
      [GROUP_KINDS.TOPIC]: defaultSettings(GROUP_KINDS.TOPIC, medianWords),
    };
    if (kept && METHODS[kept.kind].some(([id]) => id === kept.settings.method)) settings[kept.kind] = { method: kept.settings.method, k: kept.settings.k };
    // Design round 31: one question by default, so the clusters follow
    // what students said rather than which question they answered.
    const question = kept ? kept.question : (questionsOf(options.corpus)[0] ?? null);
    // touched: the person chose the number in the sentence or by a bar, so
    // a run keeps it instead of showing the most stable one.
    visits.set(fileName, { kind, settings, question, runs: [], open: null, all: new Set(), running: false, error: '', memo: null, naming: '', touched: { [GROUP_KINDS.CLUSTER]: kept?.kind === GROUP_KINDS.CLUSTER && !kept.picked, [GROUP_KINDS.TOPIC]: kept?.kind === GROUP_KINDS.TOPIC && !kept.picked } });
  }
  return visits.get(fileName);
}

const shownRun = (project, visit) => (project.computerTools.groups?.kind === visit.kind ? project.computerTools.groups : null);

function select(id, label, options, value) {
  return `<select class="field small ctWord" id="${id}" data-focus="${id}" aria-label="${esc(label)}">${options.map(([v, name]) => `<option value="${esc(String(v))}"${String(v) === String(value) ? ' selected' : ''}>${esc(name)}</option>`).join('')}</select>`;
}

// The run's settings as one sentence, each setting a control in it.
function sentenceHtml(project, visit, modelName, modelOpen, corpus) {
  const { kind } = visit;
  const s = visit.settings[kind];
  const counts = Array.from({ length: MAX_K - 1 }, (_, n) => [n + 2, `${n + 2} ${NOUN[kind]}s`]);
  const method = select('ctMethod', kind === GROUP_KINDS.CLUSTER ? 'Clustering method' : 'Topic model', METHODS[kind], s.method);
  const k = !hasNumber(s.method)
    ? 'the number of clusters it finds'
    : `${s.method === 'gsdmm' ? 'at most ' : ''}${select('ctK', kind === GROUP_KINDS.CLUSTER ? 'Number of clusters' : 'Number of topics', [[BEST, `the most stable number from ${SWEEP_KS[0]} to ${SWEEP_KS.at(-1)}`], ...counts], visit.touched[kind] ? s.k : BEST)}`;
  // Design round 42: until a number is chosen, Find compares 3 to 12 and
  // keeps the most stable, so the sentence says that, not the default 8.
  // Design round 32: asked only when some answer has more than one paragraph.
  const unit = multiParagraph(corpus)
    ? ` on ${select('ctUnit', 'Unit of analysis', [[COMPUTER_UNITS.ANSWER, 'whole answers'], [COMPUTER_UNITS.PARAGRAPH, 'paragraphs']], project.computerTools.unit)}`
    : '';
  const questions = questionsOf(corpus);
  const question = questions.length
    ? ` to ${select('ctQuestion', 'Answers to', [['', 'all questions'], ...questions.map((q) => [String(q), questionLabel(corpus, q)])], visit.question === null ? '' : String(visit.question))}`
    : '';
  const seed = `random seed <input class="field small ctWord ctSeedWord" id="ctSeed" data-focus="ctSeed" inputmode="numeric" autocomplete="off" aria-label="Random seed" value="${esc(String(project.computerTools.seed))}">`;
  const model = kind === GROUP_KINDS.CLUSTER
    ? `, embeddings of <button class="btn small show ctWord" id="ctModelWord" data-focus="ctModelWord" aria-expanded="${modelOpen}" aria-controls="ctModelBox">${esc(modelName)}</button>`
    : ', counting words';
  return `<p class="ctSentence">${method} with ${k}${unit}${question}${model}, ${seed}.</p>`;
}

const multiParagraph = (corpus) => Boolean(corpus?.units?.length) && new Set(corpus.units.map((u) => u.answerId)).size < corpus.units.length;

// Design round 32: the model's short name ("Full model"); its technical
// name is shown where it is chosen, and in the audit trail.
function modelNameOf(project) {
  const id = project.computerTools.model?.id;
  const chosen = chosenModel();
  if (!id || chosen.technical.startsWith(id)) return chosen.name;
  return MODELS.find((m) => m.technical.startsWith(id))?.name ?? id;
}

const questionLabel = (corpus, q) => corpus.questionName(q) || `Question ${q}`;


function earlierHtml(visit, run) {
  const others = visit.runs.filter((r) => r.kind === visit.kind && r.labels !== run.labels);
  if (!others.length) return '';
  const rows = others.map((r) => {
    const i = visit.runs.indexOf(r);
    const comparable = r.unit === run.unit && r.labels.length === run.labels.length;
    return `<li><span>${esc(r.line)}: ${plural(r.check.matches.length, NOUN[r.kind])}; ${comparable ? `adjusted Rand index ${adjustedRand(r.labels, run.labels).toFixed(2)} with the run shown` : 'another unit, so not comparable'}.</span>
      <button class="btn small show" data-show-run="${i}" data-focus="run-${i}">Show this run</button></li>`;
  }).join('');
  return `<details class="ctEarlier"><summary class="btn small show">Earlier runs (${others.length})</summary><ul class="ctRuns">${rows}</ul></details>`;
}

export function groupsPartHtml(options) {
  const { project, inUse, fileName, medianWords } = options;
  const visit = visitOf(fileName, project, medianWords, options);
  const { kind } = visit;
  const noun = NOUN[kind];
  const ready = kind === GROUP_KINDS.TOPIC || Boolean(inUse);
  const run = shownRun(project, visit);
  const status = visit.running
    ? `<span class="small" role="status">${esc(visit.running)}</span>`
    : visit.error ? `<span class="small warn" role="alert">${esc(visit.error)}</span>` : '';
  const kinds = [[GROUP_KINDS.CLUSTER, 'Similar answers (clustering)'], [GROUP_KINDS.TOPIC, 'Shared words (topic model)']];
  // Design round 31: Nelson's word; "groups" means faculty or year elsewhere.
  // Ane, 7 Dec: the main job comes first. Once there are clusters, reading
  // and naming them is the work; the settings and the rerun fold away above.
  const kindsHtml = `<fieldset class="ctKinds"><legend>Patterns from</legend><div class="segmented">${kinds.map(([id, label]) => `<label><input type="radio" name="ctKind" value="${id}" data-focus="ctKind-${id}"${id === kind ? ' checked' : ''}> ${esc(label)}</label>`).join('')}</div></fieldset>
    <div data-help="Clusters and topic models" data-computer="patterns">${clusterWaysSvg()}<p>${esc(HELP.cluster)}</p></div>
    <p data-help="Clusters and topic models">${esc(HELP.topic)}</p>
    <p data-help="Clusters and topic models">${esc(HELP.read)}</p>
    <p data-help="Clusters and topic models">${esc(HELP.map)}</p>
    <div data-help="Clusters and topic models">${rerunSvg()}<p>${esc(HELP.number)}</p></div>`;
  const sentence = `${sentenceHtml(project, visit, modelNameOf(project), Boolean(visit.modelOpen), options.corpus)}
    ${visit.modelOpen && kind === GROUP_KINDS.CLUSTER ? `<div id="ctModelBox">${modelPartHtml(options)}</div>` : ''}`;
  const nav = `<div class="nav"><button class="btn go" id="ctRun" data-focus="ctRun"${ready && !visit.running ? '' : ' disabled'}>${run ? 'Rerun' : `Find ${noun}s`}</button>${ready ? status : (options.waiting ?? `<span class="small">${WAITS}.</span>`)}</div>
    ${visit.running && visit.sweepLive?.length ? barsHtml(visit.sweepLive, null, noun, true, visit.sweepKs) : ''}`;
  const folded = run && !visit.running;
  const open = (folded ? visit.settingsOpen : visit.firstSettingsOpen) || visit.modelOpen ? ' open' : '';
  // Design round 40: before the first run the screen opens on its job,
  // the kind of pattern and Find clusters; the settings sentence folds
  // under Settings, as it does after a run (round 13: the "use AI" reader
  // gave up at a sentence of settings beside a greyed button).
  if (!folded) {
    return `${kindsHtml}<details class="ctSettings ctFirstSettings"${open}><summary class="btn small show">Settings</summary>${sentence}</details>
    ${nav}
    <div id="ctResult"></div>`;
  }
  // Guidelines round and round 15 cause 3 (8 Dec): once there are
  // clusters, reading and naming them comes first; how they were made, how
  // stable they are and the settings to rerun follow under them.
  return `<div id="ctResult"></div>
    <details class="ctSettings"${open}><summary class="btn small show">Settings and rerun</summary>${kindsHtml}${sentence}${nav}</details>`;
}

export function wireGroupsPart(part, options) {
  const { project, corpus, fileName, redraw, onChange, medianWords } = options;
  const visit = visitOf(fileName, project, medianWords, options);
  const setting = () => visit.settings[visit.kind];
  const fold = $('.ctSettings', part);
  if (fold) fold.ontoggle = () => { visit[fold.classList.contains('ctFirstSettings') ? 'firstSettingsOpen' : 'settingsOpen'] = fold.open; };
  for (const r of $$('input[name="ctKind"]', part)) r.onchange = () => { visit.kind = r.value; visit.open = null; redraw(`ctKind-${r.value}`); };
  $('#ctMethod', part).onchange = (event) => { setting().method = event.target.value; redraw('ctMethod'); };
  $('#ctK', part)?.addEventListener('change', (event) => {
    const best = event.target.value === BEST;
    if (!best) setting().k = Number(event.target.value);
    visit.touched[visit.kind] = !best;
  });
  const questionBox = $('#ctQuestion', part);
  if (questionBox) questionBox.onchange = () => { visit.question = questionBox.value === '' ? null : questionsOf(corpus).find((q) => String(q) === questionBox.value) ?? null; };
  const unitBox = $('#ctUnit', part);
  if (unitBox) unitBox.onchange = (event) => { if (setUnit(project.computerTools, project.history, event.target.value)) onChange(); };
  const seed = $('#ctSeed', part);
  if (seed) seed.onchange = () => { if (setSeed(project.computerTools, project.history, seed.value)) onChange(); else seed.value = project.computerTools.seed; };
  $('#ctRun', part).onclick = () => run(options, visit);
  const modelWord = $('#ctModelWord', part);
  if (modelWord) modelWord.onclick = () => { visit.modelOpen = !visit.modelOpen; redraw('ctModelWord'); };
  const modelBox = $('#ctModelBox', part);
  if (modelBox) wireModelPart(modelBox, options);
  const shown = shownRun(project, visit);
  if (shown && (shown.kind === GROUP_KINDS.TOPIC || corpus?.vectors)) showRun(part, options, visit, shown);
}

// What a sweep's results can be reused for: the same settings but the number.
const sweepKey = (project, visit, kind) => JSON.stringify([kind, visit.settings[kind].method, project.computerTools.seed, project.computerTools.unit, visit.question, project.computerTools.model?.id ?? null, leftOut(project)]);

// Design round "Short answers and non-answers" (9 Dec): the answers the
// person set aside as non-answers; a new run leaves them out and keeps
// the list, so its numbers keep pointing at the same answers.
const leftOut = (project) => [...nonAnswerIds(project.judgements)].sort();

// chosenK: a number pressed in the bars, kept as the person's choice.
async function run(options, visit, chosenK = null) {
  const { project, corpus, redraw } = options;
  const { kind } = visit;
  const { unit, seed } = project.computerTools;
  const question = visit.question;
  const left = leftOut(project);
  const what = itemsOfQuestion(itemsFor(corpus, project, unit), question, left);
  if (chosenK !== null) { visit.settings[kind].k = chosenK; visit.touched[kind] = true; }
  const settings = { ...visit.settings[kind], seed };
  const noun = NOUN[kind];
  const texts = kind === GROUP_KINDS.TOPIC ? what.items.map((i) => i.text) : null;
  const stopWords = kind === GROUP_KINDS.TOPIC ? [...stopWordsOf(project.stopWordChanges)] : null;
  // Design round 63: topic models count words by the same rule as every
  // word tool; the worker gets the project's words from the dictionary.
  const lexicon = kind === GROUP_KINDS.TOPIC ? await lexiconWhenReady(project, corpus) : null;
  const words = { wordForms: project.wordForms, countWordsAs: project.countWordsAs, separatedForms: project.separatedForms, pickedReadings: project.pickedReadings };
  const input = kind === GROUP_KINDS.CLUSTER ? { vectors: what.vectors } : { texts, stopWords, words, lexicon };
  visit.error = '';
  try {
    if (!hasNumber(settings.method)) {
      visit.running = `Running ${SHORT[settings.method]} on ${plural(what.items.length, what.unit)}, then again with the next seed to check it…`;
      redraw('ctRun');
      const result = await runJob({ task: 'cluster', settings, ...input }, { watch: options.watch }).promise;
      keep(options, visit, { result, settings, what, sweep: null, picked: false, left });
    } else {
      // Design round 32: every number from 3 to 12 (and the one chosen),
      // each with its rerun check; the bars fill in as each finishes.
      const ks = [...new Set([...SWEEP_KS, ...(visit.touched[kind] ? [settings.k] : [])])].filter((k) => k < what.items.length).sort((a, b) => a - b);
      visit.sweepLive = [];
      visit.sweepKs = ks;
      visit.running = `Comparing ${ks[0]} to ${ks.at(-1)} ${noun}s, each run twice to check it…`;
      redraw('ctRun');
      const parts = await runJob({ task: 'sweep', kind, ks, settings, ...input }, {
        watch: options.watch,
        onPartial: (part) => {
          if (!part.result.error) visit.sweepLive.push(sweepRow(part.k, part.result));
          visit.running = `Comparing ${ks[0]} to ${ks.at(-1)} ${noun}s: ${part.done} of ${part.total} done…`;
          redraw('ctRun');
        },
      }).promise;
      const done = parts.filter((p) => !p.result.error);
      if (!done.length) throw new Error(parts[0]?.result.error ?? 'no run finished');
      const sweep = done.map((p) => sweepRow(p.k, p.result));
      const best = mostStable(sweep);
      const k = visit.touched[kind] && done.some((p) => p.k === settings.k) ? settings.k : best;
      const picked = !visit.touched[kind];
      visit.settings[kind].k = k;
      visit.sweepResults = { key: sweepKey(project, visit, kind), byK: new Map(done.map((p) => [p.k, p.result])), left };
      noteSweep(project.history, sweepTrailLine(sweep, k, noun, picked));
      keep(options, visit, { result: done.find((p) => p.k === k).result, settings: { ...settings, k }, what, sweep, picked, left });
    }
  } catch (error) {
    visit.error = `It stopped: ${error.message}`;
  }
  visit.sweepLive = null;
  visit.running = false;
  redraw('ctRun');
}

// Keeps a finished run as the one shown: audit trail, names carried, said aloud.
function keep(options, visit, { result, settings, what, sweep, picked, left = [] }) {
  const { project, corpus, inUse, onChange } = options;
  const { kind } = visit;
  const question = visit.question;
  const model = kind === GROUP_KINDS.CLUSTER ? project.computerTools.model ?? { id: inUse, version: 'unknown' } : null;
  const r = { ...result, settings, unit: what.unit, model, question, questionLabel: question === null ? null : questionLabel(corpus, question), sweep, picked, left };
  const outside = r.labels.filter((x) => x < 0).length;
  if (kind === GROUP_KINDS.CLUSTER) noteClusterRun(project.history, r, outside);
  else noteTopicRun(project.history, r, outside);
  const kept = runToKeep(kind, r);
  project.computerTools.groups = kept;
  const { carried } = carryNames(project, kept, what);
  visit.runs.push({ ...kept, line: kind === GROUP_KINDS.CLUSTER ? settingsOfRun(r) : settingsOfTopicRun(r) });
  visit.open = null;
  visit.all.clear();
  const why = picked ? `, the most stable number from ${sweep[0].k} to ${sweep.at(-1).k}` : '';
  const out = left.length ? ` ${plural(left.length, 'non-answer')} left out.` : '';
  if (left.length) project.history.add(`${kind === GROUP_KINDS.TOPIC ? 'Topic model' : 'Clustering'}: left out ${plural(left.length, 'answer')} set aside as non-answers`);
  options.say(`${plural(r.groups.length, NOUN[kind])}${why}. ${stableLine(r, NOUN[kind], what.unit)}${carried.length ? ` ${plural(carried.length, 'name')} kept for the new ${NOUN[kind]}s.` : ''}${out}`);
  onChange();
}

// Sets an answer aside as a non-answer, with every answer in the same
// words, as Suggestions, Least typical and Outliers do.
function setAsideInCluster(options, what, answerId, focus) {
  const { project } = options;
  const item = what.items.find((x) => x.answerId === answerId);
  if (!item) return;
  const words = sameText(item.text);
  const ids = [...new Set(what.items.filter((x) => sameText(x.text) === words).map((x) => x.answerId))];
  for (const id of ids) project.markUnit(wholeUnit(id), UNIT_ROLES.NOT_RELEVANT, REASONS.NON_ANSWER, 'an answer in Pattern detection');
  options.onChange();
  options.redraw(focus);
  options.say(ids.length > 1 ? `Set aside as non-answers: ${ids.length} answers in the same words.` : 'Set aside as a non-answer.');
}

// The same run, under a name a kept run (often called run) cannot hide.
const rerun = (options, visit) => run(options, visit);

// A number pressed in the bars: shown at once when the comparison already
// ran it with these settings, otherwise run.
function showNumber(options, visit, k) {
  const { project, corpus, redraw } = options;
  const { kind } = visit;
  const shown = shownRun(project, visit);
  const ready = visit.sweepResults?.key === sweepKey(project, visit, kind) ? visit.sweepResults.byK.get(k) : null;
  if (!ready || !shown) { run(options, visit, k); return; }
  visit.settings[kind].k = k;
  visit.touched[kind] = true;
  const left = visit.sweepResults.left;
  const what = itemsOfQuestion(itemsFor(corpus, project, project.computerTools.unit), visit.question, left);
  keep(options, visit, { result: ready, settings: { ...visit.settings[kind], seed: project.computerTools.seed }, what, sweep: shown.sweep, picked: false, left });
  redraw(`ctBar${k}`);
}

// Design round 32: one bar per number, its height the share of groups
// stable on a rerun; the number shown is pressed. One Tab stop, arrow keys.
function barsHtml(sweep, shownK, noun, live = false, allKs = []) {
  if (!sweep?.length) return '';
  const pending = allKs.filter((k) => !sweep.some((r) => r.k === k));
  return `<div class="ctSweep"><h5 id="ctSweepHead">Stable on a rerun, by number of ${noun}s</h5>
    <div class="ctBars" role="group" aria-labelledby="ctSweepHead" data-arrows>${sweep.map((r) => `<button class="ctBar" data-sweep-k="${r.k}" data-focus="ctBar${r.k}" aria-pressed="${r.k === shownK}"${live ? ' disabled' : ''}><span class="ctBarK">${r.k}</span><span class="srOnly"> ${noun}s: </span><span class="ctBarShare">${r.same}/${r.n}</span><span class="srOnly"> stable</span><span class="ctBarFill" style="--share:${r.n ? (r.same / r.n).toFixed(3) : 0}" aria-hidden="true"></span></button>`).join('')}${pending.map((k) => `<span class="ctBar pending" aria-hidden="true"><span class="ctBarK">${k}</span><span class="ctBarShare">…</span><span class="ctBarFill"></span></span>`).join('')}</div></div>`;
}

const mapsDrawn = new WeakMap();

// Which answers a run was made from, in the words every screen uses.
function includedInRun(corpus, run, { items }) {
  const answersOf = (some) => new Set(some.map(({ answerId }) => answerId)).size;
  return includedWords({
    count: answersOf(items),
    of: answersOf(corpus.units),
    which: run.question === null || run.question === undefined ? null : `the answers to ${questionLabel(corpus, run.question)}`,
  });
}

function showRun(part, options, visit, run) {
  const { project, corpus } = options;
  const what = itemsOfQuestion(itemsFor(corpus, project, run.unit), run.question, run.left);
  const groups = shownGroups(run);
  const noun = NOUN[run.kind];
  const words = run.kind === GROUP_KINDS.TOPIC
    ? run.words
    : (() => {
      const raw = typicalWordsOf(what.items, groupsInOrder(run), { stopWords: stopWordsOf(project.stopWordChanges), head: wordRule(project, lexiconFor(project, options.corpus, () => options.redraw?.())) });
      return raw.map((list) => list.map((w) => w.word ?? w));
    })();
  const done = new Set(run.read);
  const at = visit.open ?? groups.findIndex((g) => !done.has(g.k));
  const ctx = { run, what, words, visit, noun, done, groups, project, stayed: stayedOf(run), nonAnswers: nonAnswerIds(project.judgements) };
  const outside = run.labels.filter((x) => x < 0).length;
  const total = groups.reduce((s, g) => s + g.indexes.length, 0);
  const read = groups.reduce((s, g) => s + (done.has(g.k) ? g.indexes.length : 0), 0);
  const box = $('#ctResult', part);
  // Names from a run shown before this fix (or saved elsewhere) are carried
  // when this run is drawn, once; the saved project keeps the result.
  if (project.computerTools.patterns.some((p) => p.runAt !== run.at) && carryNames(project, run, what).carried.length) options.onChange();
  const elsewhere = project.computerTools.patterns.filter((p) => p.runAt !== run.at);
  const made = `<p class="ctStable">${plural(groups.length, noun)}${run.picked && run.sweep ? `, the most stable number from ${run.sweep[0].k} to ${run.sweep.at(-1).k}` : ''}${outside ? `, ${plural(outside, what.unit)} in no ${noun}` : ''}. ${esc(stableLine(run, noun, what.unit))}</p>`;
  box.innerHTML = `${elsewhere.length ? `<p class="ctElsewhere small">Named in an earlier run, with no matching ${noun} in this one: ${elsewhere.map((p) => `<span class="ctPatternName">“${esc(p.name)}”</span> ${plural(p.answerIds.length, 'answer')}`).join(', ')}. They stay in Pattern refinement, under Read.</p>` : ''}
    <div class="ctGroupsAndMap">
      <div>
        <p class="famProgress"><b>${esc(readLine(run))}</b> · among ${esc(includedInRun(corpus, run, what))}</p>
        <progress class="famDone" max="${total}" value="${read}" aria-label="${noun}s read">${read} of ${total}</progress>
        <div class="famGroups">${groups.map((g, n) => groupHtml(ctx, g, n, n === at)).join('')}</div>
      </div>
      ${run.kind === GROUP_KINDS.CLUSTER ? '<div class="ctMapBeside" id="ctMap" aria-hidden="true"></div>' : ''}
    </div>
    <section class="ctHowMade" aria-label="How these ${noun}s were made">${made}
    ${visit.running ? '' : barsHtml(hasNumber(run.settings.method) ? run.sweep : null, run.settings.k, noun)}
    ${earlierHtml(visit, run)}</section>`;
  for (const b of $$('[data-sweep-k]', box)) b.onclick = () => showNumber(options, visit, Number(b.dataset.sweepK));
  for (const b of $$('[data-ct-non-answer]', box)) {
    // Focus stays in the list: on the next answer's button, or the cluster's name.
    const next = b.closest('li')?.nextElementSibling?.querySelector('[data-ct-non-answer]')?.dataset.focus ?? `ctGroup${visit.open}`;
    b.onclick = () => setAsideInCluster(options, what, b.dataset.ctNonAnswer, next);
  }
  $('[data-ct-rerun]', box)?.addEventListener('click', () => rerun(options, visit));
  for (const b of $$('[data-ct-group]', box)) b.onclick = () => { visit.open = Number(b.dataset.ctGroup); visit.memo = null; visit.nameError = ''; options.redraw(`ctGroup${visit.open}`); };
  const nameForm = $('.ctName', box);
  if (nameForm) {
    nameForm.onsubmit = (event) => {
      event.preventDefault();
      const k = Number(nameForm.dataset.k);
      const n = Number(nameForm.dataset.n);
      const g = groups.find((x) => x.k === k);
      const order = typicalOrder(g.indexes, run.kind === GROUP_KINDS.CLUSTER ? { vectors: what.vectors } : { texts: what.items.map((x) => x.text), words: words[k] ?? [] });
      const answerIds = [...new Set(order.map((i) => what.items[i].answerId))];
      try {
        const pattern = namePattern({ patterns: project.computerTools.patterns, categories: project.categories, history: project.history },
          { run, k, name: $('#ctPatternField', nameForm).value, answerIds, noun, shownNumber: n + 1 });
        visit.nameError = '';
        options.onChange();
        options.redraw('ctNextGroup');
        options.say(pattern ? `Pattern “${pattern.name}”: ${plural(answerIds.length, 'answer')} to read in Pattern refinement.` : 'Name removed.');
      } catch (error) {
        visit.nameError = error.message;
        options.redraw('ctPatternField');
      }
    };
  }
  const all = $('#ctAll', box);
  if (all) all.onclick = () => { const k = Number(all.dataset.k); if (visit.all.has(k)) visit.all.delete(k); else visit.all.add(k); options.redraw('ctAll'); };
  const next = $('#ctNextGroup', box);
  if (next) {
    next.onclick = () => {
      const k = Number(next.dataset.k);
      if (!run.read.includes(k)) run.read.push(k);
      visit.open = null;
      visit.memo = null;
      options.onChange();
      const left = groups.findIndex((g) => !run.read.includes(g.k));
      options.redraw(left >= 0 ? `ctGroup${left}` : 'ctRun');
      options.say(left >= 0 ? `${noun} ${left + 1} open.` : `Every ${noun} read.`);
    };
  }
  wireMemoBlocks(box, {
    open: (key) => { visit.memo = { key, draft: memoStart(run, groups, at, words, noun) }; options.redraw('memoText'); },
    cancel: () => { visit.memo = null; options.redraw('ctNextGroup'); },
    draft: (_, text, discussed) => { if (!visit.memo) return; visit.memo.draft = text; if (discussed !== undefined) visit.memo.discussed = discussed; },
    save: (key, text, { discussed = false } = {}) => {
      try { project.memos.add(aboutOf(key), text, Date.now(), [], { discussed }); } catch (error) { return error.message; }
      visit.memo = null;
      options.onChange();
      options.redraw('ctNextGroup');
      options.say(`Memo saved with today’s date, on ${aboutOf(key).kind === 'category' ? 'the pattern’s category' : 'the project'}.`);
      return null;
    },
  });
  for (const b of $$('[data-show-run]', box)) {
    b.onclick = () => {
      const r = visit.runs[Number(b.dataset.showRun)];
      project.computerTools.groups = { ...r, read: [...r.read] };
      carryNames(project, project.computerTools.groups, itemsOfQuestion(itemsFor(options.corpus, project, r.unit), r.question, r.left));
      visit.open = null;
      options.onChange();
      options.redraw('ctRun');
    };
  }
  if (run.kind === GROUP_KINDS.CLUSTER) drawMap(box, options, run, groups, at, what);
}

// Design round 31 fix (Ane, 7 Dec): a rerun or an earlier run shown again
// carries each name to the cluster that shares most of its answers.
function carryNames(project, run, what) {
  const clusters = shownGroups(run).map((g, n) => ({ k: g.k, shownNumber: n + 1, answerIds: [...new Set(g.indexes.map((i) => what.items[i].answerId))] }));
  const result = carryPatterns({ patterns: project.computerTools.patterns, history: project.history }, run, clusters, NOUN[run.kind]);
  for (const { pattern, moved } of result.carried) project.patternRerun(pattern.name, moved);
  return result;
}

// Groups in the run's own numbering (k), for the typical words.
function groupsInOrder(run) {
  const byK = new Map();
  run.labels.forEach((k, i) => { if (k >= 0) { if (!byK.has(k)) byK.set(k, []); byK.get(k).push(i); } });
  return [...byK.keys()].sort((a, b) => a - b).map((k) => ({ indexes: byK.get(k) }));
}

// The memo starts with what it is about, so it makes sense on the Memos page.
function memoStart(run, groups, at, words, noun) {
  const g = groups[at];
  if (!g) return '';
  const top = (words[g.k] ?? []).slice(0, 3).join(', ');
  return `${noun.charAt(0).toUpperCase()}${noun.slice(1)} ${at + 1} (${g.indexes.length}${top ? `; ${top}` : ''}): `;
}

async function drawMap(box, options, run, groups, at, what) {
  const map = $('#ctMap', box);
  if (!map || !what.mapRequest) return;
  try {
    let made = mapsDrawn.get(options.corpus);
    if (!made) { made = new Map(); mapsDrawn.set(options.corpus, made); }
    const key = what.unit;
    if (!made.has(key)) made.set(key, options.corpus.maps.layoutFor(what.mapRequest).then((l) => l.positions));
    const positions = await made.get(key);
    if (!map.isConnected) return;
    // Design round 31: a run on one question names its items by their place in the whole list.
    const full = (i) => (what.fullIndex ? what.fullIndex[i] : i);
    const onPick = (n) => { const visit = visits.get(options.fileName); if (!visit) return; visit.open = n; visit.memo = null; visit.nameError = ''; options.redraw(`ctGroup${n}`); };
    renderAreaMap(map, { layout: { positions }, groups: groups.map((g) => ({ indexes: g.indexes.map(full) })), unit: what.unit, name: NOUN[run.kind], picture: true, chosen: at, onPick });
  } catch {
    map.remove();
  }
}

// The guidelines round (8 Dec 2026, double diamond round 2 lock): on a
// laptop the clusters are listed in the list of steps (ui/stepThings.js),
// in their own numbers' order, so the list, the map's counts and the
// headings agree. The lines in the step stay for narrow windows.
export function clusterThings(ws) {
  const visit = visits.get(ws.fileName);
  const run = visit && shownRun(ws.project, visit);
  if (!run || visit.running) return [];
  const groups = shownGroups(run);
  const done = new Set(run.read);
  const at = visit.open ?? groups.findIndex((g) => !done.has(g.k));
  const noun = NOUN[run.kind];
  const unitNoun = run.unit === 'paragraph' ? 'paragraph' : 'answer';
  const most = Math.max(1, ...groups.map((g) => g.indexes.length));
  return groups.map((g, n) => {
    const pattern = patternOf(ws.project.computerTools.patterns, run, g.k);
    const read = done.has(g.k);
    return {
      id: String(n),
      nameHtml: `${esc(noun.charAt(0).toUpperCase() + noun.slice(1))} ${n + 1}${pattern ? ` <span class="ctPatternName">“${esc(pattern.name)}”</span>` : ''}`,
      count: g.indexes.length.toLocaleString('en-GB'),
      spoken: `${unitNoun}s${read ? ', read' : ''}`,
      share: [g.indexes.length, most],
      colour: null,
      left: read ? 0 : 1,
      current: n === at,
    };
  });
}

export function pickCluster(ws, id, container) {
  const visit = visits.get(ws.fileName);
  if (!visit) return;
  visit.open = Number(id);
  visit.memo = null;
  visit.nameError = '';
  ws.render();
  container.querySelector(`#ctGroupHead${Number(id)}`)?.focus({ preventScroll: true });
}
