// Epic H9, third part of the Computer tools screen: word-based topic models
// and word pairs, with honest warnings. They count words, so they need no
// embedding model and are ready as soon as the file is open. Topics are
// computer suggestions like clusters: a count and top words, never a name
// or a colour, and "Make a code from this" works the same way.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { adjustedRand, MOSTLY_SAME } from '../../core/clustering.js';
import { collocations, coOccurrence, MIN_PAIR, SPAN } from '../../core/collocations.js';
import { stopWordsOf } from '../../core/wordCounts.js';
import { noteTopicRun, notePairs, settingsOfTopicRun, topicStabilityWords, unitName } from '../../core/computerTools.js';
import { itemsFor } from './items.js';
import { runJob } from './workerJob.js';
import { suggestionsHtml, wireSuggestions, pickCellHtml, makeFromPickedHtml, wirePick } from './suggestions.js';

// Design round 23: one short note per option; the rest is under Help.
const METHODS = [
  ['lda', 'LDA (latent Dirichlet allocation)', 'For long texts that mix topics.'],
  ['nmf', 'NMF (non-negative matrix factorisation)', 'For longer texts; TF-IDF weighted.'],
  ['gsdmm', 'GSDMM (for short texts)', 'One topic per answer.'],
];
const METHOD_HELP = 'LDA is built for long texts such as articles, where each text mixes several topics; answers of a few sentences leave it little to count, so its topics often mix unrelated words and change from run to run. NMF splits the table of words per text (weighted by TF-IDF) into topics; it is also built for longer texts, and on short answers a topic often follows one common word. GSDMM is made for short texts: each answer gets one topic, and it finds the number of topics itself, up to the number you set, so an answer that mixes topics is put in one.';
const SHOWN_PAIRS = 40;
const MAX_K = 30;

const visits = new Map();
const visitOf = (fileName) => {
  if (!visits.has(fileName)) visits.set(fileName, { method: 'gsdmm', k: 8, runs: [], shown: null, picked: null, deciding: null, running: false, error: '', pairs: null, pairsKind: 'network', counted: new Set() });
  return visits.get(fileName);
};

const radios = (name, options, value) => options.map(([id, label, note]) => `<label class="ctChoice"><input type="radio" name="${name}" value="${id}" data-focus="${name}-${id}"${id === value ? ' checked' : ''}>
  <span><b>${esc(label)}</b> <span class="small">${esc(note)}</span></span></label>`).join('');

function topicTableHtml(run, picked) {
  const rows = run.groups.map((g, k) => `<tr><th scope="row">${pickCellHtml('ctPickTopic', k, `Topic ${k + 1}`, picked)}</th><td>${g.indexes.length}</td>
    <td>${run.words[k].length ? esc(run.words[k].join(', ')) : '<span class="small">no words</span>'}</td>
    <td>${run.check.matches[k] >= MOSTLY_SAME ? 'Mostly the same' : 'Changed'}</td></tr>`).join('');
  return `<div class="gridWrap"><table class="ctTable"><caption>Topics, largest first, each with the texts where it is the main topic. Computer suggestions: the computer does not name them.</caption>
    <thead><tr><th scope="col">Topic</th><th scope="col">${run.unit === 'answer' ? 'Answers' : 'Paragraphs'}</th><th scope="col">Top words</th><th scope="col">Stable on a rerun?</th></tr></thead>
    <tbody>${rows}</tbody></table></div>
    ${makeFromPickedHtml('ctMakeTopic', 'topic', picked)}`;
}

function earlierHtml(visit) {
  const others = visit.runs.filter((r) => r !== visit.shown);
  if (!others.length) return '';
  return `<h3>Earlier topic models in this session</h3><ul class="ctRuns">${others.map((r) => {
    const i = visit.runs.indexOf(r);
    const comparable = r.unit === visit.shown.unit;
    return `<li><span>${esc(settingsOfTopicRun(r))}: ${plural(r.groups.length, 'topic')}; ${comparable ? `adjusted Rand index ${adjustedRand(r.labels, visit.shown.labels).toFixed(2)} with the run shown` : 'another unit, so not comparable'}.</span>
      <button class="btn small show" data-show-topics="${i}" data-focus="topics-${i}">Show this run</button></li>`;
  }).join('')}</ul>`;
}

function pairsHtml(visit) {
  if (!visit.pairs) return '';
  const { kind, pairs, network } = visit.pairs;
  if (kind === 'collocations') {
    if (!pairs.length) return '<p class="small" role="status">No pair passes the limits.</p>';
    const rows = pairs.slice(0, SHOWN_PAIRS).map((p) => `<tr><th scope="row">${esc(p.a)} · ${esc(p.b)}</th><td>${p.logDice.toFixed(1)}</td><td>${p.count}</td><td>${p.students}</td></tr>`).join('');
    return `<div class="gridWrap"><table class="ctTable"><caption>Collocations, strongest first${pairs.length > SHOWN_PAIRS ? ` (${SHOWN_PAIRS} of ${pairs.length})` : ''}</caption>
      <thead><tr><th scope="col">Pair</th><th scope="col">log-Dice</th><th scope="col">Co-occurrences</th><th scope="col">Students</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  if (!network.length) return '<p class="small" role="status">No pair passes the limits.</p>';
  const rows = network.slice(0, SHOWN_PAIRS).map((n) => `<tr><th scope="row">${esc(n.word)}</th><td>${n.texts}</td><td>${n.partners.map((p) => `${esc(p.word)} <span class="small">${p.logDice.toFixed(1)}</span>`).join(', ')}</td></tr>`).join('');
  return `<div class="gridWrap"><table class="ctTable"><caption>The word co-occurrence network as a list: each word with its strongest partners (log-Dice)${network.length > SHOWN_PAIRS ? `, ${SHOWN_PAIRS} of ${network.length} words` : ''}</caption>
    <thead><tr><th scope="col">Word</th><th scope="col">Texts</th><th scope="col">Used most with it (collocates)</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

export function topicPartHtml({ project, corpus }, fileName) {
  const visit = visitOf(fileName);
  const unit = unitName(project.computerTools.unit);
  const ready = Boolean(corpus);
  const status = visit.running ? `<span class="small" role="status">${esc(visit.running)}</span>` : `<span class="small warn" role="alert">${esc(visit.error)}</span>`;
  const r = visit.shown;
  const outside = r ? r.labels.filter((x) => x < 0).length : 0;
  const result = r ? `<h3>Run shown: ${esc(settingsOfTopicRun(r))}</h3>
    <p class="ctStable">${plural(r.groups.length, 'topic')}${outside ? `, ${plural(outside, r.unit)} with no main topic` : ''}, from ${plural(r.vocabulary, 'word')} used in 3 texts or more. ${esc(topicStabilityWords(r))}</p>
    ${topicTableHtml(r, visit.picked)}
    <div id="ctTopicDecide"></div>
    ${earlierHtml(visit)}` : '';
  // Design round 15: collocates are beside each word's concordance now;
  // the co-occurrence network stays here.
  const kinds = [['network', 'Co-occurrence network: words in the same text']];
  return `<h2 id="ctTopicTitle">Topic models and word co-occurrence</h2>
    <p data-help="Topic models and word co-occurrence">Topic models count words, so they need no embedding model and miss ideas said in different words. Use them to compare with the clusters. Stop words and placeholders are left out. They work on ${unit}, with the same seed as clustering.</p>
    <p data-help="Topic models and word co-occurrence">${esc(METHOD_HELP)}</p>
    <p data-help="Topic models and word co-occurrence">The stability check runs every time: the model runs again with the next seed. On short answers, expect topics to change.</p>
    <fieldset class="ctField"><legend>Topic model</legend>${radios('ctTopicMethod', METHODS, visit.method)}</fieldset>
    <div class="ctField"><label for="ctTopicK"><b>${visit.method === 'gsdmm' ? 'Most topics' : 'Number of topics'}</b></label>
      <div class="ctRow"><input id="ctTopicK" class="field ctK" type="number" min="2" max="${MAX_K}" value="${visit.k}" data-focus="ctTopicK"></div></div>
    <div class="nav"><button class="btn go" id="ctTopicRun" data-focus="ctTopicRun"${ready && !visit.running ? '' : ' disabled'}>Run topic model</button> ${status}</div>
    ${result}
    <h3>Co-occurrence network</h3>
    <p class="small">Pairs seen ${MIN_PAIR} times or more, by 2 students or more. Scores are log-Dice (highest 14).</p>
    <p data-help="Topic models and word co-occurrence">Few word pairs are reliable in short answers: 200 students write only some thousand words per question, so most pairs are seen once or twice. log-Dice does not grow with the size of the file. Collocates of a single word are beside its concordance.</p>
    ${kinds.length > 1 ? `<fieldset class="ctField"><legend class="srOnly">Kind of pairs</legend><div class="ctRow">${kinds.map(([id, label]) => `<label class="toggle"><input type="radio" name="ctPairs" value="${id}" data-focus="ctPairs-${id}"${visit.pairsKind === id ? ' checked' : ''}> ${esc(label)}</label>`).join('')}</div></fieldset>` : ''}
    <div class="nav"><button class="btn go" id="ctPairsRun" data-focus="ctPairsRun"${ready ? '' : ' disabled'}>Find co-occurrences</button></div>
    ${pairsHtml(visit)}`;
}

export function wireTopicPart(part, options) {
  const { project, corpus, fileName, redraw, onChange, watch } = options;
  const visit = visitOf(fileName);
  for (const r of $$('input[name="ctTopicMethod"]', part)) r.onchange = () => { visit.method = r.value; redraw(`ctTopicMethod-${r.value}`); };
  for (const r of $$('input[name="ctPairs"]', part)) r.onchange = () => { visit.pairsKind = r.value; visit.pairs = null; redraw(`ctPairs-${r.value}`); };
  const k = $('#ctTopicK', part);
  k.onchange = () => { const n = Math.round(Number(k.value)); visit.k = Number.isFinite(n) ? Math.min(MAX_K, Math.max(2, n)) : 8; k.value = visit.k; };
  const stopWords = () => stopWordsOf(project.stopWordChanges);

  $('#ctTopicRun', part).onclick = async () => {
    const what = itemsFor(corpus, project, project.computerTools.unit);
    const settings = { method: visit.method, k: visit.k, seed: project.computerTools.seed };
    visit.error = '';
    visit.running = `Running ${METHODS.find(([id]) => id === visit.method)[0].toUpperCase()} twice (the second run is the stability check)…`;
    redraw('ctTopicRun');
    try {
      const result = await runJob({ task: 'topics', settings, texts: what.items.map((i) => i.text), stopWords: [...stopWords()] }, { watch }).promise;
      const run = { ...result, settings, unit: what.unit };
      visit.runs.push(run);
      visit.shown = run;
      visit.picked = null;
      visit.deciding = null;
      options.say(`Topic model done: ${plural(run.groups.length, 'topic')}. ${topicStabilityWords(run)}`);
      noteTopicRun(project.history, run, run.labels.filter((x) => x < 0).length);
      onChange();
    } catch (error) {
      visit.error = `The topic model stopped: ${error.message}`;
    }
    visit.running = false;
    redraw('ctTopicRun');
  };

  $('#ctPairsRun', part).onclick = () => {
    const kind = visit.pairsKind;
    if (kind === 'collocations') {
      const texts = corpus.units.map((u) => ({ text: project.deid.shown(u.text, u.personId, u.id), personId: u.personId }));
      visit.pairs = { kind, pairs: collocations(texts, stopWords()) };
    } else {
      const what = itemsFor(corpus, project, project.computerTools.unit);
      visit.pairs = { kind, ...coOccurrence(what.items, stopWords()) };
    }
    const found = (visit.pairs.pairs ?? visit.pairs.network ?? []).length;
    options.say(found ? `${plural(found, kind === 'collocations' ? 'pair' : 'word')} found.` : 'No pair passes the limits.');
    if (!visit.counted.has(`${kind}|${found}`)) { notePairs(project.history, kind, found); visit.counted.add(`${kind}|${found}`); onChange(); }
    redraw('ctPairsRun');
  };

  for (const b of $$('[data-show-topics]', part)) b.onclick = () => { visit.shown = visit.runs[Number(b.dataset.showTopics)]; visit.picked = null; visit.deciding = null; redraw('ctTopicRun'); };
  wirePick(part, {
    name: 'ctPickTopic', button: 'ctMakeTopic', noun: 'topic', visit,
    onMake: (t) => {
      const r = visit.shown;
      visit.deciding = { k: t, indexes: r.groups[t].indexes, code: null, decided: new Map(), shown: 20, origin: `topic ${t + 1} of ${r.groups.length} (top words: ${r.words[t].slice(0, 5).join(', ')}), ${settingsOfTopicRun(r)}` };
      redraw(null);
      $('#ctCodeField', part)?.focus();
    },
  });
  const decide = $('#ctTopicDecide', part);
  if (decide && visit.deciding) {
    const what = itemsFor(corpus, project, visit.shown.unit);
    decide.innerHTML = suggestionsHtml(visit.deciding, what);
    wireSuggestions(decide, { ...options, visit, what });
  }
}
