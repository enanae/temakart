// Theories you bring (abductive analysis, round 1 design, option A): a
// short list of theories, each with what it predicts. Answers are later
// marked "Surprising for" one of them, on the answer itself.
import { $, $$, esc } from './dom.js';
import { keepTyped, usesTyped } from './typedFields.js';
import { plural } from './plural.js';

export function renderTheoriesStep(body, ws) {
  const book = ws.project.theories;
  const editing = ws.theoryEditing ?? null;
  const removing = ws.theoryRemoving ?? null;
  body.innerHTML = `<div class="box preStep theoryStep"><h2 class="toolHead">Theories you bring</h2>
    <p class="small" id="theoryHelp">Name each theory and what it would lead you to expect.</p>
    <p data-help="">Abduction starts from the theories you read with (Timmermans and Tavory 2012). While you read, mark an answer “Surprising for” a theory when it does not fit what the theory predicts. Changes are written in the audit trail.</p>
    ${book.size ? `<ul class="theoryList">${book.theories.map((t) => item(t, book, editing, removing)).join('')}</ul>` : '<p class="small">No theories yet.</p>'}
    ${editing ? '' : addForm(book.size)}
    ${expectationNote(ws.project.expectation)}
    <p class="srOnly" id="theorySay" aria-live="polite"></p></div>`;
  wire(body, ws);
}

function item(theory, book, editing, removing) {
  if (editing === theory.id) return `<li class="theory">${fields('edit', theory)}
    <div class="nav"><button class="btn make" id="theorySave" ${usesTyped('editTheory', 'editPredicts')} data-focus="theorySave">Save</button><button class="btn" id="theoryCancel" ${usesTyped('editTheory', 'editPredicts')}>Cancel</button></div>
    <p class="formError" id="theoryError" role="alert"></p></li>`;
  const count = book.surprisesFor(theory.id).length;
  const surprises = count ? plural(count, 'surprising answer') : 'No surprising answers yet';
  if (removing === theory.id) return `<li class="theory"><p><b>Remove “${esc(theory.name)}”${count ? ` and its ${plural(count, 'marked surprise')}` : ''}?</b></p>
    <div class="nav"><button class="btn away final" id="theoryRemoveYes" data-focus="theoryRemoveYes">Remove</button><button class="btn" id="theoryKeep" data-focus="theoryKeep">Keep it</button></div></li>`;
  return `<li class="theory"><b>${esc(theory.name)}</b>
    <span class="small">${theory.predicts ? `Predicts: ${esc(theory.predicts)}` : 'No prediction written yet.'}</span>
    <span class="small">${surprises}</span>
    <div class="nav"><button class="btn small" data-edit="${theory.id}" data-focus="edit-${theory.id}">Edit</button><button class="btn small away" data-remove="${theory.id}" data-focus="remove-${theory.id}">Remove</button></div></li>`;
}

function fields(prefix, theory = { name: '', predicts: '' }) {
  return `<label for="${prefix}Theory"><b>Theory</b> <span class="small">(and author, if you like)</span></label>
    <input id="${prefix}Theory" class="field" data-focus="${prefix}Theory" ${keepTyped(theory.id)} value="${esc(theory.name)}" autocomplete="off">
    <label for="${prefix}Predicts"><b>What it predicts</b> <span class="small">in this data</span></label>
    <input id="${prefix}Predicts" class="field" data-focus="${prefix}Predicts" ${keepTyped(theory.id)} value="${esc(theory.predicts)}" autocomplete="off">`;
}

function addForm(count) {
  return `<form class="theoryAdd" id="theoryAdd">${fields('add')}
    <div class="nav"><button class="btn make" type="submit" id="theoryAddButton" data-focus="addTheory">Add ${count ? 'another' : 'a'} theory</button></div>
    <p class="formError" id="theoryAddError" role="alert"></p></form>`;
}

// A note written on the method screen before this step existed, kept so
// nothing the person wrote is hidden.
function expectationNote(expectation) {
  if (!expectation?.text) return '';
  return `<details class="theoryNote"><summary class="btn small show showHide">Your note from the method screen</summary><p class="small expectText">${esc(expectation.text)}</p></details>`;
}

function wire(body, ws) {
  const say = (text) => { $('#theorySay', body).textContent = text; };
  const add = $('#theoryAdd', body);
  if (add) add.onsubmit = (event) => {
    event.preventDefault();
    try {
      const theory = ws.project.addTheory($('#addTheory', body).value, $('#addPredicts', body).value);
      ws.focusNext('addTheory');
      ws.changed();
      ws.say(`“${theory.name}” added.`);
    } catch (error) {
      $('#theoryAddError', body).textContent = error.message;
      $('#addTheory', body).focus();
    }
  };
  for (const button of $$('[data-edit]', body)) button.onclick = () => {
    ws.theoryEditing = button.dataset.edit;
    ws.focusNext('editTheory');
    ws.render();
  };
  for (const button of $$('[data-remove]', body)) button.onclick = () => {
    ws.theoryRemoving = button.dataset.remove;
    ws.focusNext('theoryKeep');
    ws.render();
  };
  const save = $('#theorySave', body);
  if (save) save.onclick = () => {
    const id = ws.theoryEditing;
    try {
      const change = ws.project.updateTheory(id, { name: $('#editTheory', body).value, predicts: $('#editPredicts', body).value });
      ws.theoryEditing = null;
      ws.focusNext(`edit-${id}`);
      ws.changed();
      ws.say(change ? 'Saved.' : 'Nothing changed.');
    } catch (error) {
      $('#theoryError', body).textContent = error.message;
    }
  };
  const cancel = $('#theoryCancel', body);
  if (cancel) cancel.onclick = () => { const id = ws.theoryEditing; ws.theoryEditing = null; ws.focusNext(`edit-${id}`); ws.render(); };
  const yes = $('#theoryRemoveYes', body);
  if (yes) yes.onclick = () => {
    const theory = ws.project.removeTheory(ws.theoryRemoving);
    ws.theoryRemoving = null;
    ws.focusNext('addTheory');
    ws.changed();
    ws.say(`“${theory.name}” removed.`);
  };
  const keep = $('#theoryKeep', body);
  if (keep) keep.onclick = () => { const id = ws.theoryRemoving; ws.theoryRemoving = null; ws.focusNext(`remove-${id}`); ws.render(); };
  for (const field of $$('input', body)) field.onkeydown = (event) => { if (event.key === 'Escape' && cancel) cancel.click(); };
  say('');
}
