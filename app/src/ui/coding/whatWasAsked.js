// What a question asked, over its answers in Familiarisation. Many survey
// exports hold only a column name ("tverr.fordel"), so the person can write
// in the words of the survey once; they then stand beside the answers
// everywhere (corpus.questionLabel). Pressed in place, no dialog.
import { $, esc } from '../dom.js';
import { keepTyped, usesTyped } from '../typedFields.js';

const nameOf = (ws, question) => ws.corpus.questionName(question);

export function whatWasAskedHtml(ws, question) {
  if (!nameOf(ws, question)) return '';
  if (ws.askedOpen === question) return formHtml(ws, question);
  if (ws.corpus.writtenIn(question)) return '<button class="btn small" id="writeAsked" data-focus="writeAsked">Edit the question</button>';
  return ws.corpus.questionWording(question) ? '' // the file has the words itself
    : '<button class="btn small make" id="writeAsked" data-focus="writeAsked">Write what was asked</button>';
}

const formHtml = (ws, question) => `<form class="askedForm" id="askedForm">
    <label class="small" for="askedText">What was asked, in the words of the survey</label>
    <div class="nav"><input class="field" id="askedText" data-focus="askedText" ${keepTyped(question)} autocomplete="off" value="${esc(ws.corpus.questionWording(question))}">
      <button class="btn small make" type="submit">Save</button><button class="btn small" type="button" id="askedCancel" ${usesTyped('askedText')}>Cancel</button></div>
  </form>`;

export function wireWhatWasAsked(body, ws, question) {
  const show = (open, focus) => { ws.askedOpen = open; ws.focusNext(focus); ws.render(); };
  $('#writeAsked', body)?.addEventListener('click', () => show(question, 'askedText'));
  $('#askedCancel', body)?.addEventListener('click', () => show(null, 'writeAsked'));
  const form = $('#askedForm', body);
  if (!form) return;
  form.onkeydown = (event) => { if (event.key === 'Escape') { event.preventDefault(); show(null, 'writeAsked'); } };
  form.onsubmit = (event) => {
    event.preventDefault();
    const changed = ws.project.writeWhatWasAsked(question, $('#askedText', body).value, nameOf(ws, question).toLowerCase());
    ws.askedOpen = null;
    ws.focusNext('writeAsked');
    if (changed) { ws.changed(); ws.say(ws.corpus.writtenIn(question) ? 'Wrote what was asked.' : 'Removed what was asked.'); } else ws.render();
  };
}
