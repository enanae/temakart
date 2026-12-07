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
import { plural } from '../plural.js';
import { renderAreaMap } from '../../map/areaMap.js';
import { adjustedRand } from '../../core/clustering.js';
import { typicalWordsOf } from '../../core/clusterWords.js';
import { stopWordsOf } from '../../core/wordCounts.js';
import { noteClusterRun, noteTopicRun, setSeed, setUnit, settingsOfRun, settingsOfTopicRun, COMPUTER_UNITS } from '../../core/computerTools.js';
import { GROUP_KINDS, TYPICAL, RANDOM, defaultSettings, runToKeep, shownGroups, typicalOrder, randomPick, stableLine, readLine } from '../../core/groupRuns.js';
import { modelPartHtml, wireModelPart } from './modelPart.js';
import { memoBlockHtml, wireMemoBlocks, aboutOf } from '../memoBlock.js';
import { itemsFor, itemsOfQuestion } from './items.js';
import { carryPatterns, namePattern, patternOf } from '../../core/patterns.js';
import { runJob } from './workerJob.js';

const METHODS = {
  [GROUP_KINDS.CLUSTER]: [['kmeans', 'k-means'], ['agglomerative', 'agglomerative clustering'], ['hdbscan', 'BERTopic-style clustering (UMAP + HDBSCAN)']],
  [GROUP_KINDS.TOPIC]: [['gsdmm', 'GSDMM'], ['lda', 'LDA'], ['nmf', 'NMF']],
};
const NOUN = { [GROUP_KINDS.CLUSTER]: 'cluster', [GROUP_KINDS.TOPIC]: 'topic' };
const MAX_K = 30;

const HELP = {
  cluster: 'Clustering puts answers with similar embeddings together. k-means splits everything into k clusters; every answer lands in one, also answers that fit none well, so it is the simplest to report. Agglomerative clustering joins the closest answers step by step (average linkage) until k are left, with no random start. BERTopic-style clustering finds dense regions after UMAP, so it chooses the number itself and leaves some answers in no cluster.',
  topic: 'Topic models count words, so they need no embedding model and miss ideas said in other words. GSDMM is made for short texts: each answer gets one topic, and it finds the number itself, up to the number set (Yin and Wang 2014). LDA and NMF are built for longer texts that mix topics; on answers of a sentence or two their topics often follow one common word.',
  read: 'Most typical answers are the closest to the middle of the group (clusters) or use most of its top words (topics). The two random answers are picked with the seed, so you see more than the best examples. A group that changed on a rerun with the next seed is shown last: read it with care, or try another number of groups.',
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
    if (kept) settings[kept.kind] = { method: kept.settings.method, k: kept.settings.k };
    // Design round 31: one question by default, so the clusters follow
    // what students said rather than which question they answered.
    const question = kept ? kept.question : (questionsOf(options.corpus)[0] ?? null);
    visits.set(fileName, { kind, settings, question, runs: [], open: null, all: new Set(), running: false, error: '', memo: null, naming: '' });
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
  const k = s.method === 'hdbscan'
    ? 'the number of clusters it finds'
    : `${s.method === 'gsdmm' ? 'at most ' : ''}${select('ctK', kind === GROUP_KINDS.CLUSTER ? 'Number of clusters' : 'Number of topics', counts, s.k)}`;
  const unit = select('ctUnit', 'Unit of analysis', [[COMPUTER_UNITS.ANSWER, 'whole answers'], [COMPUTER_UNITS.PARAGRAPH, 'paragraphs']], project.computerTools.unit);
  const questions = questionsOf(corpus);
  const question = questions.length
    ? ` to ${select('ctQuestion', 'Answers to', [['', 'all questions'], ...questions.map((q) => [String(q), questionLabel(corpus, q)])], visit.question === null ? '' : String(visit.question))}`
    : '';
  const seed = s.method === 'agglomerative' ? 'no random start' : `seed <input class="field small ctWord ctSeedWord" id="ctSeed" data-focus="ctSeed" inputmode="numeric" autocomplete="off" aria-label="Random seed" value="${esc(String(project.computerTools.seed))}">`;
  const model = kind === GROUP_KINDS.CLUSTER
    ? `, embeddings of <button class="btn small show ctWord" id="ctModelWord" data-focus="ctModelWord" aria-expanded="${modelOpen}" aria-controls="ctModelBox">${esc(modelName ?? 'the embedding model')}</button>`
    : ', counting words';
  return `<p class="ctSentence">${method} with ${k} on ${unit}${question}${model}, ${seed}.</p>`;
}

const questionLabel = (corpus, q) => corpus.questionName(q) || `Question ${q}`;

function answerHtml(what, i) {
  return `<li><span class="small">${esc(what.meta(i))}</span><span class="t">${esc(what.items[i].text)}</span></li>`;
}

function groupHtml(ctx, g, n, open) {
  const { run, what, words, visit, noun, done, project } = ctx;
  const pattern = patternOf(project.computerTools.patterns, run, g.k);
  const unitNoun = run.unit === 'paragraph' ? 'paragraph' : 'answer';
  const name = `${noun.charAt(0).toUpperCase()}${noun.slice(1)} ${n + 1}`;
  const stable = g.stable ? 'stable on a rerun' : 'not stable on a rerun';
  const top = words[g.k] ?? [];
  const head = `<b>${esc(name)}</b>${pattern ? ` <span class="ctPatternName">“${esc(pattern.name)}”</span>` : ''} · ${plural(g.indexes.length, unitNoun)}${top.length ? ` · ${top.slice(0, 3).map(esc).join(', ')}` : ''} · ${stable}`;
  if (!open) {
    return `<button class="famGroupLine" data-ct-group="${n}" data-focus="ctGroup${n}" aria-expanded="false">${done.has(g.k) ? '<span class="famTick" aria-label="read">✓</span> ' : ''}${head}</button>`;
  }
  const ordered = typicalOrder(g.indexes, run.kind === GROUP_KINDS.CLUSTER ? { vectors: what.vectors } : { texts: what.items.map((x) => x.text), words: top });
  const typical = ordered.slice(0, TYPICAL);
  const random = randomPick(ordered, typical, RANDOM, run.settings.seed + g.k);
  const all = visit.all.has(g.k);
  const list = all
    ? `<h5>All ${g.indexes.length}, most typical first</h5><ol class="famAnswers">${ordered.map((i) => answerHtml(what, i)).join('')}</ol>`
    : `<h5>Most typical</h5><ol class="famAnswers">${typical.map((i) => answerHtml(what, i)).join('')}</ol>
       ${random.length ? `<h5>Random</h5><ol class="famAnswers">${random.map((i) => answerHtml(what, i)).join('')}</ol>` : ''}`;
  const others = ctx.groups.some((x, m) => m !== n && !done.has(x.k));
  // Design round 31: a memo on a pattern with a category is a memo on it.
  const memoAbout = pattern?.categoryId && project.categories.byId(pattern.categoryId) ? { kind: 'category', ref: pattern.categoryId } : { kind: 'project', ref: null };
  // Design round 31: a name you give after reading makes the cluster a
  // pattern to read in Pattern refinement. It can be changed or cleared.
  const naming = `<form class="ctName" data-k="${g.k}" data-n="${n}">
      <label for="ctPatternField">Name this pattern</label>
      <div class="ctNameRow"><input class="field" id="ctPatternField" data-focus="ctPatternField" autocomplete="off" value="${esc(pattern?.name ?? '')}">
      <button class="btn${pattern ? '' : ' make'}" type="submit" data-focus="ctNameIt">${pattern ? 'Rename' : 'Name it'}</button></div>
      ${visit.nameError ? `<p class="small warn" role="alert">${esc(visit.nameError)}</p>` : ''}
    </form>`;
  const memo = memoBlockHtml(memoAbout, memoAbout.kind === 'category' ? project.memos.about('category', memoAbout.ref) : [], visit.memo, { heading: `Memo on ${name.toLowerCase()}` });
  return `<section class="famCluster ctGroup${g.stable ? '' : ' unstable'}" aria-labelledby="ctGroupHead${n}">
    <h4 id="ctGroupHead${n}" tabindex="-1" data-focus="ctGroup${n}">${head}</h4>
    ${top.length ? `<p class="small">${run.kind === GROUP_KINDS.CLUSTER ? 'Typical words (class-based TF-IDF)' : 'Top words'}: ${top.map(esc).join(', ')}</p>` : ''}
    ${list}
    ${naming}
    <div class="nav">
      ${g.indexes.length > TYPICAL + RANDOM ? `<button class="btn small show" id="ctAll" data-k="${g.k}" data-focus="ctAll" aria-expanded="${all}">${all ? `Show ${TYPICAL + RANDOM}` : `Show all ${g.indexes.length}`}</button>` : ''}
      <button class="btn go" id="ctNextGroup" data-k="${g.k}" data-focus="ctNextGroup">${others ? `Next ${noun}` : 'Mark as read'}</button>
    </div>
    ${memo}
  </section>`;
}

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
  return `<fieldset class="ctKinds"><legend>Patterns from</legend><div class="segmented">${kinds.map(([id, label]) => `<label><input type="radio" name="ctKind" value="${id}" data-focus="ctKind-${id}"${id === kind ? ' checked' : ''}> ${esc(label)}</label>`).join('')}</div></fieldset>
    <p data-help="Clusters and topic models">${esc(HELP.cluster)}</p>
    <p data-help="Clusters and topic models">${esc(HELP.topic)}</p>
    <p data-help="Clusters and topic models">${esc(HELP.read)}</p>
    <p data-help="Clusters and topic models">${esc(HELP.map)}</p>
    ${sentenceHtml(project, visit, project.computerTools.model?.id ?? null, Boolean(visit.modelOpen), options.corpus)}
    ${visit.modelOpen && kind === GROUP_KINDS.CLUSTER ? `<div id="ctModelBox">${modelPartHtml(options)}</div>` : ''}
    <div class="nav"><button class="btn go" id="ctRun" data-focus="ctRun"${ready && !visit.running ? '' : ' disabled'}>${run ? 'Rerun' : `Find ${noun}s`}</button>${ready ? status : '<span class="small">The clusters can be found once the similar answers are ready.</span>'}</div>
    <div id="ctResult"></div>`;
}

export function wireGroupsPart(part, options) {
  const { project, corpus, fileName, redraw, onChange, medianWords } = options;
  const visit = visitOf(fileName, project, medianWords, options);
  const setting = () => visit.settings[visit.kind];
  for (const r of $$('input[name="ctKind"]', part)) r.onchange = () => { visit.kind = r.value; visit.open = null; redraw(`ctKind-${r.value}`); };
  $('#ctMethod', part).onchange = (event) => { setting().method = event.target.value; redraw('ctMethod'); };
  $('#ctK', part)?.addEventListener('change', (event) => { setting().k = Number(event.target.value); });
  const questionBox = $('#ctQuestion', part);
  if (questionBox) questionBox.onchange = () => { visit.question = questionBox.value === '' ? null : questionsOf(corpus).find((q) => String(q) === questionBox.value) ?? null; };
  $('#ctUnit', part).onchange = (event) => { if (setUnit(project.computerTools, project.history, event.target.value)) onChange(); };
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

async function run(options, visit) {
  const { project, corpus, inUse, redraw, onChange, watch } = options;
  const { kind } = visit;
  const { unit, seed } = project.computerTools;
  const question = visit.question;
  const what = itemsOfQuestion(itemsFor(corpus, project, unit), question);
  const settings = { ...visit.settings[kind], seed };
  const name = METHODS[kind].find(([id]) => id === settings.method)[1];
  visit.error = '';
  visit.running = `Running ${name} on ${plural(what.items.length, what.unit)}, then again with the next seed to check it…`;
  redraw('ctRun');
  try {
    let result;
    if (kind === GROUP_KINDS.CLUSTER) {
      result = await runJob({ task: 'cluster', settings, vectors: what.vectors }, { watch }).promise;
    } else {
      const stopWords = [...stopWordsOf(project.stopWordChanges)];
      result = await runJob({ task: 'topics', settings, texts: what.items.map((i) => i.text), stopWords }, { watch }).promise;
    }
    const model = kind === GROUP_KINDS.CLUSTER ? project.computerTools.model ?? { id: inUse, version: 'unknown' } : null;
    const r = { ...result, settings, unit: what.unit, model, question, questionLabel: question === null ? null : questionLabel(corpus, question) };
    const outside = r.labels.filter((x) => x < 0).length;
    if (kind === GROUP_KINDS.CLUSTER) noteClusterRun(project.history, r, outside);
    else noteTopicRun(project.history, r, outside);
    const kept = runToKeep(kind, r);
    project.computerTools.groups = kept;
    const { carried } = carryNames(project, kept, what);
    visit.runs.push({ ...kept, line: kind === GROUP_KINDS.CLUSTER ? settingsOfRun(r) : settingsOfTopicRun(r) });
    visit.open = null;
    visit.all.clear();
    options.say(`${plural(r.groups.length, NOUN[kind])} found. ${stableLine(r, NOUN[kind])}${carried.length ? ` ${plural(carried.length, 'name')} carried to the new ${NOUN[kind]}s.` : ''}`);
    onChange();
  } catch (error) {
    visit.error = `It stopped: ${error.message}`;
  }
  visit.running = false;
  redraw('ctRun');
}

const mapsDrawn = new WeakMap();

function showRun(part, options, visit, run) {
  const { project, corpus } = options;
  const what = itemsOfQuestion(itemsFor(corpus, project, run.unit), run.question);
  const groups = shownGroups(run);
  const noun = NOUN[run.kind];
  const words = run.kind === GROUP_KINDS.TOPIC
    ? run.words
    : (() => {
      const raw = typicalWordsOf(what.items, groupsInOrder(run), { stopWords: stopWordsOf(project.stopWordChanges) });
      return raw.map((list) => list.map((w) => w.word ?? w));
    })();
  const done = new Set(run.read);
  const at = visit.open ?? groups.findIndex((g) => !done.has(g.k));
  const ctx = { run, what, words, visit, noun, done, groups, project };
  const outside = run.labels.filter((x) => x < 0).length;
  const total = groups.reduce((s, g) => s + g.indexes.length, 0);
  const read = groups.reduce((s, g) => s + (done.has(g.k) ? g.indexes.length : 0), 0);
  const box = $('#ctResult', part);
  // Names from a run shown before this fix (or saved elsewhere) are carried
  // when this run is drawn, once; the saved project keeps the result.
  if (project.computerTools.patterns.some((p) => p.runAt !== run.at) && carryNames(project, run, what).carried.length) options.onChange();
  const elsewhere = project.computerTools.patterns.filter((p) => p.runAt !== run.at);
  box.innerHTML = `${elsewhere.length ? `<p class="ctElsewhere small">Named in an earlier run, with no matching ${noun} in this one: ${elsewhere.map((p) => `<span class="ctPatternName">“${esc(p.name)}”</span> ${plural(p.answerIds.length, 'answer')}`).join(', ')}. They stay in Pattern refinement, under Read.</p>` : ''}<p class="ctStable">${plural(groups.length, noun)}${outside ? `, ${plural(outside, what.unit)} in no ${noun}` : ''}. ${esc(stableLine(run, noun))}</p>
    ${earlierHtml(visit, run)}
    <div class="ctGroupsAndMap">
      <div>
        <p class="famProgress"><b>${esc(readLine(run))}</b> · ${read} of ${plural(total, what.unit)}</p>
        <progress class="famDone" max="${total}" value="${read}" aria-label="${noun}s read">${read} of ${total}</progress>
        <div class="famGroups">${groups.map((g, n) => groupHtml(ctx, g, n, n === at)).join('')}</div>
      </div>
      ${run.kind === GROUP_KINDS.CLUSTER ? '<div class="ctMapBeside" id="ctMap" aria-hidden="true"></div>' : ''}
    </div>`;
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
    draft: (_, text) => { if (visit.memo) visit.memo.draft = text; },
    save: (key, text) => {
      try { project.memos.add(aboutOf(key), text); } catch (error) { return error.message; }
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
      carryNames(project, project.computerTools.groups, itemsOfQuestion(itemsFor(options.corpus, project, r.unit), r.question));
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
  return carryPatterns({ patterns: project.computerTools.patterns, history: project.history }, run, clusters, NOUN[run.kind]);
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
    renderAreaMap(map, { layout: { positions }, groups: groups.map((g) => ({ indexes: g.indexes.map(full) })), unit: what.unit, name: NOUN[run.kind], picture: true, chosen: at });
  } catch {
    map.remove();
  }
}
