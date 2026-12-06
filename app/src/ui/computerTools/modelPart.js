// Epic H7, first part of the Computer tools screen: the embedding model,
// the unit of analysis and the random seed.
//
// The models (embed/modelChoice.js) are the ones the model bench (H10,
// PR 70) found worth offering: the multilingual MiniLM, in full and in a
// light copy that reads Latin letters only, and NB-SBERT, made for
// Norwegian. Each shows its download, its memory, its speed and a fit note
// for this computer. A model that needs more memory than the browser
// reports is shown but cannot be chosen, with the reason.
import { $, $$, esc, formatBytes } from '../dom.js';
import { keptModel } from '../../embed/modelStore.js';
import { chosenModel, modelById } from '../../embed/modelChoice.js';
import { modelThreads } from '../../embed/threads.js';
import { COMPUTER_UNITS, setUnit, setSeed, cleanSeed } from '../../core/computerTools.js';

// navigator.deviceMemory is rounded down (0.25 to 8) and only Chromium
// browsers give it; Safari and Firefox say nothing.
export const reportedMemory = () => (typeof navigator !== 'undefined' && navigator.deviceMemory > 0 ? navigator.deviceMemory : null);

// { allowed, note }: whether this computer can take the model, in words.
export function fitFor(model, memory = reportedMemory()) {
  if (!model.needsGb) return { allowed: true, note: '' };
  if (memory === null) return { allowed: true, note: `This browser does not say how much memory this computer has. Choose this model only on a computer with ${model.needsGb} GB of memory or more.` };
  if (memory < model.needsGb) return { allowed: false, note: `Not offered on this computer: the browser reports ${memory} GB of memory, and this model needs a computer with ${model.needsGb} GB or more.` };
  return { allowed: true, note: `Fits this computer: the browser reports ${memory} GB of memory or more.` };
}

// How many processor cores the model reads with on this computer.
export function coresLine(threads = modelThreads()) {
  return threads > 1
    ? `On this computer the model reads with ${threads} processor cores at once.`
    : 'On this computer the model reads with one processor core.';
}

// Design round 23: the option says the memory in a few words.
const memoryOf = (model) => {
  const gb = /about ([\d.]+ GB)/.exec(model.memory ?? '')?.[1];
  return gb ? `, about ${gb} of memory` : '';
};

const bytesOf = (manifest) => [...Object.values(manifest.files), manifest.runtime].reduce((sum, e) => sum + e.bytes, 0);

function optionHtml({ model, manifest }, { chosen, inUse, kept }) {
  const fit = fitFor(model);
  const tags = [
    model.id === inUse ? '<span class="ctTag">Reads this file now</span>' : '',
    kept ? '<span class="ctTag plain">Kept in this browser</span>' : '',
  ].join('');
  return `<label class="ctModel${fit.allowed ? '' : ' off'}">
    <input type="radio" name="ctModel" value="${esc(model.id)}" data-focus="${model.id === chosen ? 'ctModel-chosen' : `ctModel-${esc(model.id)}`}"${model.id === chosen ? ' checked' : ''}${fit.allowed ? '' : ' disabled'}>
    <span class="ctModelText"><span><b>${esc(model.name)}</b> ${tags}</span>
      <span class="small mono">${esc(model.technical)}</span>
      <span class="small">${esc(model.reads)}</span>
      <span class="small">${formatBytes(bytesOf(manifest))} download${kept ? ', kept' : ''}${memoryOf(model)}. ${esc(model.speed.split(':')[0].replace(/\.?$/, '.'))}</span>
      ${fit.note ? `<span class="small fit${fit.allowed ? '' : ' warn'}">${esc(fit.note)}</span>` : ''}</span></label>`;
}

function unitHtml(unit) {
  const radio = (value, label) => `<label class="toggle"><input type="radio" name="ctUnit" value="${value}" data-focus="ctUnit-${value}"${unit === value ? ' checked' : ''}> ${label}</label>`;
  return `<fieldset class="ctField"><legend>Unit of analysis</legend>
    <div class="ctRow">${radio(COMPUTER_UNITS.ANSWER, 'Whole answers')}${radio(COMPUTER_UNITS.PARAGRAPH, 'Paragraphs')}</div>
    <p data-help="Unit of analysis">What clustering and topic models group and count. The model always reads paragraphs; a whole answer is the mean of its paragraphs’ embeddings. Sentences are not offered: the model is not reliable on very short texts.</p></fieldset>`;
}

function seedHtml(seed) {
  return `<div class="ctField"><label for="ctSeed"><b>Random seed</b></label>
    <div class="ctRow"><input id="ctSeed" class="field ctSeed" inputmode="numeric" autocomplete="off" value="${seed}" data-focus="ctSeed" aria-describedby="ctSeedNote">
      <button class="btn small make" id="ctSeedSet" data-focus="ctSeedSet">Use this seed</button></div>
    <p class="small" id="ctSeedNote">A whole number from 0 to 2,147,483,647.</p>
    <p data-help="Random seed">Clustering and topic models start from the seed, so the same file, model, unit and seed produce the same result again. The map of all answers always uses seed 42, so its picture does not move.</p>
    <p class="small warn" id="ctSeedError" role="alert"></p></div>`;
}

// The folded part: one line with what read the file and the unit and seed,
// and one button to change them.
export function modelShortHtml({ project, inUse }) {
  const { unit, seed, model } = project.computerTools;
  const version = model ? `, version ${esc(model.version)}` : '';
  return `<h2 id="ctModelTitle">Embedding model</h2>
    <div class="ctModelShort"><p>Read with <b>${esc(modelById(inUse).name)}</b>${version}. Unit: <b>${unit === COMPUTER_UNITS.PARAGRAPH ? 'paragraphs' : 'whole answers'}</b>. Seed: <b>${seed}</b>.</p>
      <button class="btn" id="ctModelOpen" data-focus="ctModelOpen">Change model, unit or seed</button></div>`;
}

export function wireModelShort(part, { onOpen }) {
  $('#ctModelOpen', part).onclick = onOpen;
}

// While the list of models is still on its way, the part shows what it can.
export function modelPartHtml({ project, inUse }) {
  const { unit, seed, model } = project.computerTools;
  const read = model ? `This file was last read with <span class="mono">${esc(model.id)}</span>, version ${esc(model.version)}.` : 'The file has not been read by a model yet.';
  return `<h2 id="ctModelTitle">Embedding model</h2>
    <p data-help="Embedding model">The embedding model turns each paragraph into a list of numbers (an embedding), so that paragraphs with similar meaning get similar numbers. Similar answers, the map of all answers and clustering all use it. Model, version, unit and seed are written in the audit trail when they change.</p>
    <p class="small">${read} ${esc(coresLine())}</p>
    <fieldset class="ctField ctModels" id="ctModels"><legend class="srOnly">Embedding model</legend><p class="small">Finding the models…</p></fieldset>
    <div class="nav"><button class="btn go" id="ctModelRun" data-focus="ctModelRun" disabled>Use this model</button>
      <span class="small" id="ctModelHelp">${inUse ? '' : 'Wait until the file has been read.'}</span></div>
    ${unitHtml(unit)}
    ${seedHtml(seed)}`;
}

export async function wireModelPart(part, { project, models, inUse, onSwitchModel, onChange, redraw }) {
  for (const radio of $$('input[name="ctUnit"]', part)) {
    radio.onchange = () => { if (setUnit(project.computerTools, project.history, radio.value)) { onChange(); redraw(`ctUnit-${radio.value}`); } };
  }
  const seed = $('#ctSeed', part);
  const useSeed = () => {
    const clean = cleanSeed(seed.value);
    $('#ctSeedError', part).textContent = clean === null ? 'The seed must be a whole number from 0 to 2,147,483,647.' : '';
    if (clean !== null && setSeed(project.computerTools, project.history, clean)) { onChange(); redraw('ctSeedSet'); }
  };
  $('#ctSeedSet', part).onclick = useSeed;
  seed.onkeydown = (event) => { if (event.key === 'Enter') { event.preventDefault(); useSeed(); } };

  const list = await models.catch(() => []);
  const box = $('#ctModels', part);
  if (!box?.isConnected) return;
  const kept = await Promise.all(list.map(({ manifest }) => keptModel(manifest).then((k) => k.kept, () => false)));
  let chosen = inUse ?? chosenModel().id; // while the file is read: the model reading it
  box.innerHTML = `<legend class="srOnly">Embedding model</legend>${list.map((entry, i) => optionHtml(entry, { chosen, inUse, kept: kept[i] })).join('')}`;
  const run = $('#ctModelRun', part);
  const help = $('#ctModelHelp', part);
  const update = () => {
    run.disabled = !inUse || chosen === inUse;
    if (inUse && chosen !== inUse) {
      const { manifest } = list.find((e) => e.model.id === chosen);
      help.textContent = `Reads every paragraph again. ${kept[list.findIndex((e) => e.model.id === chosen)] ? '' : `Downloads ${formatBytes(bytesOf(manifest))} first. `}Your codes, themes and memos stay.`;
    } else if (inUse) help.textContent = '';
  };
  for (const radio of $$('input[name="ctModel"]', box)) radio.onchange = () => { chosen = radio.value; update(); };
  run.onclick = () => onSwitchModel(chosen);
  update();
}
