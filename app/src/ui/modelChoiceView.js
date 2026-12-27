// The start screen's word on the embedding model. The choice itself moved
// to the Computer tools screen (epic H7: one place for every technical
// setting; people who never want it never meet it). One thing stays here,
// because it matters before the first file is read: on a computer with
// little memory the light model is offered in one press (Ane, 2026-12-04:
// people decide which model). Until they do, the file decides (modelFor
// in embed/modelChoice.js).
import { $ } from './dom.js';
import { chosenModel } from '../embed/modelChoice.js';

const LOW_MEMORY_GB = 4;
// navigator.deviceMemory is rounded and only some browsers give it.
const lowMemory = () => typeof navigator !== 'undefined' && navigator.deviceMemory > 0 && navigator.deviceMemory <= LOW_MEMORY_GB;

export function modelChoiceHtml() {
  return '<p class="small lowMemory" id="lowMemory" role="status" hidden></p>';
}

// onChoose(id) when the person takes the light model.
export function wireModelChoice(container, { onChoose }) {
  const line = $('#lowMemory', container);
  if (!lowMemory() || chosenModel().id !== 'full') return;
  line.hidden = false;
  line.innerHTML = `This computer has ${LOW_MEMORY_GB} GB of memory or less. For text in Latin letters, such as Norwegian, the light embedding model makes exactly the same embeddings as the full model, with less memory.
    <button class="btn small make" id="useLight">Use the light model</button>`;
  $('#useLight', line).onclick = () => {
    onChoose('latin');
    line.textContent = 'This browser now uses the light model. You can change it under Embedding model, in the Method panel.';
  };
}
