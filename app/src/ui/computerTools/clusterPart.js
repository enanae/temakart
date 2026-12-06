// Epic H8, second part of the Computer tools screen: clustering and maps.
// The person picks a clustering method and a map layout and presses Run.
// Clusters come back with a stability check in plain words beside the
// number, are drawn as view C of the whole map (grey dashed outlines with a
// count, map/areaMap.js, epic G4) and listed as a table with their typical
// words. "Make a code from this" starts a code from a cluster, with its
// answers as suggestions to accept or reject.
//
// Runs are kept for this visit only, so two models, seeds or methods can be
// compared (adjusted Rand index); each run is written in the audit trail.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { renderAreaMap } from '../../map/areaMap.js';
import { adjustedRand, MAX_AGGLOMERATIVE, MOSTLY_SAME } from '../../core/clustering.js';
import { MAX_TSNE } from '../../core/otherLayouts.js';
import { typicalWordsOf } from '../../core/clusterWords.js';
import { stopWordsOf } from '../../core/wordCounts.js';
import { noteClusterRun, settingsOfRun, stabilityWords, unitName } from '../../core/computerTools.js';
import { itemsFor } from './items.js';
import { runJob } from './workerJob.js';
import { suggestionsHtml, wireSuggestions, pickCellHtml, makeFromPickedHtml, wirePick } from './suggestions.js';

// Design round 23: one short note per option; the full comparison is
// under Help (METHOD_HELP, LAYOUT_HELP).
const METHODS = [
  ['none', 'None', 'No clusters.'],
  ['kmeans', 'k-means', 'You choose k; simplest to report.'],
  ['agglomerative', 'Agglomerative clustering', 'You choose k; no random start.'],
  ['hdbscan', 'BERTopic-style (UMAP + HDBSCAN)', 'Finds k itself; leaves outliers out.'],
];
const METHOD_HELP = `If you are unsure, start with k-means: it is the simplest to describe in a method section. k-means splits everything into k clusters of similar embeddings; every item lands in a cluster, also items that fit none well. Agglomerative clustering joins the closest items step by step (average linkage) until k clusters are left, with no random start, for up to ${MAX_AGGLOMERATIVE.toLocaleString('en-GB')} items. BERTopic-style clustering finds dense regions after UMAP, so you do not choose k; items in no dense region are left out and counted. It is built for many short texts.`;
const LAYOUTS = [
  ['umap', 'UMAP', 'Same layout as the map of all answers.'],
  ['classical', 'Classical scaling', 'Keeps large distances best.'],
  ['tsne', 't-SNE', 'Keeps close neighbours close.'],
];
const LAYOUT_HELP = `Classical scaling shows the two directions in which the embeddings differ most (the same as principal component analysis here). t-SNE keeps close neighbours close and pulls clusters apart, for up to ${MAX_TSNE.toLocaleString('en-GB')} items.`;
const LAYOUT_NAMES = Object.fromEntries(LAYOUTS.map(([id, name]) => [id, name]));
const MAX_K = 40;

// This visit's state per file: the settings picked, the runs made, the map
// layouts made, the run shown and any code being made from a cluster.
const visits = new Map();
const visitOf = (fileName) => {
  if (!visits.has(fileName)) visits.set(fileName, { method: 'none', k: 8, layout: 'umap', runs: [], layouts: new Map(), shown: null, picked: null, deciding: null, running: false, error: '' });
  return visits.get(fileName);
};

const radios = (name, options, value, disabled = false) => options.map(([id, label, note]) => `<label class="ctChoice"><input type="radio" name="${name}" value="${id}" data-focus="${name}-${id}"${id === value ? ' checked' : ''}${disabled ? ' disabled' : ''}>
  <span><b>${esc(label)}</b> <span class="small">${esc(note)}</span></span></label>`).join('');

function runTableHtml(run, words, picked) {
  const rows = run.groups.map((g, k) => `<tr><th scope="row">${pickCellHtml('ctPickCluster', k, `Cluster ${k + 1}`, picked)}</th><td>${g.indexes.length}</td>
    <td>${words[k].length ? esc(words[k].join(', ')) : '<span class="small">no word used by two students or more</span>'}</td>
    <td>${run.check.matches[k] >= MOSTLY_SAME ? 'Mostly the same' : 'Changed'}</td></tr>`).join('');
  return `<div class="gridWrap"><table class="ctTable"><caption>Clusters, largest first</caption>
    <thead><tr><th scope="col">Cluster</th><th scope="col">${run.unit === 'answer' ? 'Answers' : 'Paragraphs'}</th><th scope="col">Typical words (class-based TF-IDF)</th><th scope="col">Stable on a rerun?</th></tr></thead>
    <tbody>${rows}</tbody></table></div>
    ${makeFromPickedHtml('ctMakeCluster', 'cluster', picked)}`;
}

function earlierHtml(visit) {
  const others = visit.runs.filter((r) => r !== visit.shown);
  if (!others.length) return '';
  const rows = others.map((r) => {
    const comparable = r.unit === visit.shown.unit && r.labels.length === visit.shown.labels.length;
    const agreement = comparable ? `adjusted Rand index ${adjustedRand(r.labels, visit.shown.labels).toFixed(2)} with the run shown` : 'another unit, so not comparable';
    return `<li><span>${esc(settingsOfRun(r))}: ${plural(r.groups.length, 'cluster')}; ${agreement}.</span>
      <button class="btn small show" data-show-run="${visit.runs.indexOf(r)}" data-focus="run-${visit.runs.indexOf(r)}">Show this run</button></li>`;
  }).join('');
  return `<h3>Earlier runs in this session</h3>
    <p data-help="Clustering">Earlier runs compare models, seeds and methods on the same items. An adjusted Rand index of 1 means the same clusters, 0 no more alike than chance.</p>
    <ul class="ctRuns">${rows}</ul>`;
}

export function clusterPartHtml({ project, inUse }, fileName) {
  const visit = visitOf(fileName);
  const ready = Boolean(inUse);
  const unit = unitName(project.computerTools.unit);
  const kOn = visit.method === 'kmeans' || visit.method === 'agglomerative';
  const status = visit.running ? `<span class="small" role="status">${esc(visit.running)}</span>` : `<span class="small warn" role="alert">${esc(visit.error)}</span>`;
  return `<h2 id="ctClusterTitle">Clustering and maps</h2>
    <p data-help="Clustering">Clustering puts ${unit} with similar embeddings together. Clusters are computer suggestions to read and question, for example as prompts for constant comparison; they are not codes or categories until you make them so, and the computer does not name them.</p>
    <p data-help="Clustering">${esc(METHOD_HELP)}</p>
    <p data-help="Clustering">${esc(LAYOUT_HELP)} On a map, items close together have similar embeddings. Distances between groups far apart mean little, and how big a clump looks says nothing about how many items it holds: the table has the counts.</p>
    <p data-help="Clustering">On the 200 made-up interviews, k-means took 5 seconds and BERTopic-style with t-SNE 10 seconds on 2 processor cores; a weak laptop may take 3 times as long.</p>
    <fieldset class="ctField"><legend>Clustering method</legend>
      ${radios('ctMethod', METHODS, visit.method)}</fieldset>
    <div class="ctField"${kOn ? '' : ' hidden'}><label for="ctK"><b>Number of clusters (k)</b></label>
      <div class="ctRow"><input id="ctK" class="field ctK" type="number" min="2" max="${MAX_K}" value="${visit.k}" data-focus="ctK"></div></div>
    <fieldset class="ctField"><legend>Map layout</legend>${radios('ctLayout', LAYOUTS, visit.layout)}</fieldset>
    <div class="nav"><button class="btn go" id="ctRun" data-focus="ctRun"${ready && visit.method !== 'none' && !visit.running ? '' : ' disabled'}>Run clustering</button>
      ${ready ? status : '<span class="small">Wait until the file has been read.</span>'}</div>
    <div id="ctResult"></div>`;
}

export function wireClusterPart(part, options) {
  const { project, corpus, fileName, onChange, redraw, watch } = options;
  const visit = visitOf(fileName);
  for (const r of $$('input[name="ctMethod"]', part)) r.onchange = () => { visit.method = r.value; redraw(`ctMethod-${r.value}`); };
  for (const r of $$('input[name="ctLayout"]', part)) r.onchange = () => { visit.layout = r.value; redraw(`ctLayout-${r.value}`); };
  const k = $('#ctK', part);
  k.onchange = () => { const n = Math.round(Number(k.value)); visit.k = Number.isFinite(n) ? Math.min(MAX_K, Math.max(2, n)) : 8; k.value = visit.k; };
  $('#ctRun', part).onclick = () => run(options, visit);
  if (visit.shown && corpus?.vectors) showRun(part, options, visit);
}

async function run(options, visit) {
  const { project, corpus, model, redraw, onChange, watch } = options;
  const { unit, seed } = project.computerTools;
  const what = itemsFor(corpus, project, unit);
  const settings = { method: visit.method, k: visit.k, seed };
  visit.error = '';
  visit.running = `Running ${METHODS.find(([id]) => id === visit.method)[1]} on ${plural(what.items.length, unitName(unit) === 'paragraphs' ? 'paragraph' : 'answer')}…`;
  redraw('ctRun');
  try {
    const result = await runJob({ task: 'cluster', settings, vectors: what.vectors }, { watch }).promise;
    const r = { ...result, settings, unit: what.unit, model, layout: visit.layout };
    visit.runs.push(r);
    visit.shown = r;
    visit.picked = null;
    options.say(`Clustering done: ${plural(r.groups.length, 'cluster')}. ${stabilityWords(r)}`);
    noteClusterRun(project.history, r, what.items.length - r.groups.reduce((s, g) => s + g.indexes.length, 0));
    onChange();
  } catch (error) {
    visit.error = `The clustering stopped: ${error.message}`;
  }
  visit.running = false;
  redraw('ctRun');
}

async function layoutFor(options, visit, what) {
  const key = `${what.unit}|${visit.layout}|${options.model.id}`;
  if (!visit.layouts.has(key)) {
    const made = visit.layout === 'umap'
      ? options.corpus.maps.layoutFor(what.mapRequest).then((l) => l.positions)
      : runJob({ task: 'layout', method: visit.layout, vectors: what.vectors }, { watch: options.watch }).promise;
    visit.layouts.set(key, made);
    made.catch(() => visit.layouts.delete(key));
  }
  return visit.layouts.get(key);
}

async function showRun(part, options, visit) {
  const { project, corpus } = options;
  const r = visit.shown;
  const what = itemsFor(corpus, project, r.unit);
  const words = typicalWordsOf(what.items, r.groups, { stopWords: stopWordsOf(project.stopWordChanges) });
  const box = $('#ctResult', part);
  const outside = what.items.length - r.groups.reduce((s, g) => s + g.indexes.length, 0);
  box.innerHTML = `<h3>Run shown: ${esc(settingsOfRun(r))}</h3>
    <p class="ctStable">${plural(r.groups.length, 'cluster')}${outside ? `, ${plural(outside, r.unit)} in no cluster` : ''}. ${esc(stabilityWords(r))}</p>
    <div id="ctMap"><p class="small" role="status">Drawing the map (${esc(LAYOUT_NAMES[visit.layout])})…</p></div>
    ${runTableHtml(r, words, visit.picked)}
    <div id="ctDecide">${visit.deciding ? suggestionsHtml(visit.deciding, what) : ''}</div>
    ${earlierHtml(visit)}`;
  wirePick(box, {
    name: 'ctPickCluster', button: 'ctMakeCluster', noun: 'cluster', visit,
    onMake: (k) => {
      visit.deciding = { run: r, k, code: null, decided: new Map(), shown: 20, origin: `cluster ${k + 1} of ${r.groups.length}, ${settingsOfRun(r)}` };
      options.redraw(null);
      $('#ctCodeField', part)?.focus();
    },
  });
  for (const b of $$('[data-show-run]', box)) b.onclick = () => { visit.shown = visit.runs[Number(b.dataset.showRun)]; visit.picked = null; visit.deciding = null; options.redraw('ctRun'); };
  if (visit.deciding) wireSuggestions($('#ctDecide', box), { ...options, visit, what });
  try {
    const positions = await layoutFor(options, visit, what);
    const map = $('#ctMap', box);
    if (!map?.isConnected) return;
    renderAreaMap(map, {
      layout: { positions },
      groups: r.groups,
      unit: r.unit,
      name: 'Cluster',
      textHtml: (i) => esc(what.items[i].text),
      meta: (i) => what.meta(i),
    });
  } catch (error) {
    const map = $('#ctMap', box);
    if (map) map.innerHTML = `<p class="small warn" role="alert">The map could not be drawn: ${esc(error.message)}</p>`;
  }
}
