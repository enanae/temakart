// The start screen's choice of embedding model (Ane, 2026-12-04: people
// choose; see embed/modelChoice.js). Each option says what it reads well,
// how much it downloads and how much memory it needs.
import { $, $$, esc, formatBytes } from './dom.js';
import { MODELS, chosenModel } from '../embed/modelChoice.js';

// navigator.deviceMemory is rounded and only some browsers give it.
const LOW_MEMORY_GB = 4;
const lowMemory = () => typeof navigator !== 'undefined' && navigator.deviceMemory > 0 && navigator.deviceMemory <= LOW_MEMORY_GB;

const option = (m, chosen) => `<label class="toggle modelOption">
  <input type="radio" name="model" value="${m.id}" ${m.id === chosen ? 'checked' : ''}>
  <span><b>${esc(m.name)}</b> <span class="small" data-size="${m.id}"></span>
  <span class="small">${esc(m.reads)} ${esc(m.memory)}</span></span></label>`;

export function modelChoiceHtml() {
  const chosen = chosenModel().id;
  return `<fieldset class="modelChoice">
    <legend>Embedding model</legend>
    ${MODELS.map((m) => option(m, chosen)).join('')}
    <p class="small" id="lowMemory" hidden>This computer has ${LOW_MEMORY_GB} GB of memory or less, so the light model is the better fit if your text is in Latin letters.</p>
    <p class="small">Both run on this computer only. Switching downloads the other model the next time a file is read, deletes the one kept now, and finds the similar answers again.</p>
  </fieldset>`;
}

// models: a promise of [{ model, manifest }]; onChoose(id) when one is picked.
export async function wireModelChoice(container, { models, onChoose }) {
  for (const input of $$('input[name="model"]', container)) input.onchange = () => onChoose(input.value);
  $('#lowMemory', container).hidden = !lowMemory();
  const list = await models.catch(() => []);
  for (const { model, manifest } of list) {
    const slot = container.querySelector(`[data-size="${model.id}"]`);
    const bytes = [...Object.values(manifest.files), manifest.runtime].reduce((sum, e) => sum + e.bytes, 0);
    if (slot) slot.textContent = `${formatBytes(bytes)} download`;
  }
}
