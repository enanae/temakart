// Epic H7: the embedding model. Unit and seed are in the run sentence of
// Clusters and topic models (design round 30).
//
// The models (embed/modelChoice.js) are the ones the model bench (H10,
// PR 70) found worth offering: the multilingual MiniLM, in full and in a
// light copy that reads Latin letters only, and NB-SBERT, made for
// Norwegian. Each shows its download, its memory, its speed and a fit note
// for this computer. A model that needs more memory than the browser
// reports is shown but cannot be chosen, with the reason.
import { $, $$, esc, formatBytes } from '../dom.js';
import { keptModel } from '../../embed/modelStore.js';
import { chosenModel } from '../../embed/modelChoice.js';
import { modelThreads } from '../../embed/threads.js';
import { notOfferedHtml } from './notOffered.js';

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
    ? `On this computer the model uses ${threads} processor cores at once.`
    : 'On this computer the model uses one processor core.';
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
    model.id === inUse ? '<span class="ctTag">In use for this file</span>' : '',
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

// Design round 30, part 3: the model is chosen in place, where it is named
// (the Method panel and the run sentence of Clusters and topic models); the
// separate screen is gone. It serves the whole project, so the part says so.
// While the list of models is still on its way, the part shows what it can.
export function modelPartHtml({ project, inUse }) {
  const { model } = project.computerTools;
  const read = model ? `This file’s similar answers were last found with <span class="mono">${esc(model.id)}</span>, version ${esc(model.version)}.` : 'No similar answers have been found for this file yet.';
  return `<div class="ctModelInPlace">
    <p><b>Used for the whole project:</b> similar answers, suggestions, the map of all answers, clustering and topic models.</p>
    <p data-help="Embedding model">The embedding model turns each paragraph into a list of numbers (an embedding), so that paragraphs with similar meaning get similar numbers. Similar answers, the map of all answers and clustering all use it. Model, version, unit and seed are written in the audit trail when they change.</p>
    <p class="small">${read} ${esc(coresLine())}</p>
    <fieldset class="ctField ctModels" id="ctModels"><legend class="srOnly">Embedding model</legend><p class="small">Finding the models…</p></fieldset>
    <div class="nav"><button class="btn go" id="ctModelRun" data-focus="ctModelRun" disabled>Use this model</button>
      <span class="small" id="ctModelHelp">${inUse ? '' : 'Wait until the similar answers are ready.'}</span></div>
    ${notOfferedHtml()}
  </div>`;
}

export async function wireModelPart(part, { models, inUse, onSwitchModel }) {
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
      help.textContent = `Finds the similar answers again for every paragraph. ${kept[list.findIndex((e) => e.model.id === chosen)] ? '' : `Downloads ${formatBytes(bytesOf(manifest))} first. `}Your codes, themes and memos stay.`;
    } else if (inUse) help.textContent = '';
  };
  for (const radio of $$('input[name="ctModel"]', box)) radio.onchange = () => { chosen = radio.value; update(); };
  run.onclick = () => onSwitchModel(chosen);
  update();
}
