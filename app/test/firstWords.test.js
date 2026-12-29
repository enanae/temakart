// 29 Dec 2026: words given up for a similar code stay with their answer, so
// that a code that has come to hold several ideas can be seen (constant
// comparison, Glaser and Strauss 1967).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, settle } from './lib/screen.js';
import { attachCodes } from '../src/ui/coding/similarNames.js';
import { answersUnderHtml } from '../src/ui/coding/answersUnderCode.js';
import { Project } from '../src/core/project.js';

const SIMILAR = 'fields work in different ways';
const OWN = 'theories point different ways';
const STOPPED = 400; // the similar codes come once the typing stops

// Types in a field for answer 0 and presses the similar code that comes.
async function chooseSimilarFor(typed) {
  const { ws } = await codingScreen({ method: { id: 'ta', kind: 'codebook' }, answers: [{ text: 'Teoriene sprikte.' }, { text: 'Fagene jobbet ulikt.' }], step: 'readCode' });
  ws.project.codeAnswer(ws.answers[1].id, SIMILAR);
  ws.vectors = ws.answers.map(() => Float32Array.of(1, 0));
  ws.readOne = async () => Float32Array.of(1, 0);
  Object.defineProperty(ws, 'hasMeaning', { value: true });
  ws.variety = { likeSeen: () => 0, markRead() {} };
  const form = document.createElement('form');
  form.innerHTML = '<input class="field">';
  ws.container.append(form);
  const field = form.querySelector('input');
  attachCodes(field, ws, { index: 0 });
  Object.defineProperty(document, 'activeElement', { value: field, configurable: true });
  field.value = typed;
  field.dispatchEvent(new window.Event('input'));
  await settle(STOPPED);
  const options = [...form.querySelectorAll('[role="option"]')];
  const pressOption = (text) => options.find((li) => li.textContent.includes(text)).dispatchEvent(new window.Event('click'));
  const done = () => delete document.activeElement;
  return { ws, id: ws.answers[0].id, field, options, pressOption, done };
}

test('what is typed stands first, as a new code, over the similar codes', async () => {
  const { options, field, pressOption, ws, id, done } = await chooseSimilarFor(OWN);
  assert.match(options[0].textContent, new RegExp(`${OWN}.*in your own words`));
  assert.match(options[1].textContent, new RegExp(SIMILAR));
  pressOption(OWN);
  assert.equal(field.value, OWN);
  ws.addCode(field.value);
  assert.equal(ws.project.firstWords.at(id, OWN), null, 'nothing was given up');
  done();
});

test('words given up for a similar code stay with the answer and are shown under the code', async () => {
  const { ws, id, field, pressOption, done } = await chooseSimilarFor(OWN);
  pressOption(SIMILAR);
  ws.addCode(field.value);
  assert.equal(ws.project.firstWords.at(id, SIMILAR), OWN);
  assert.match(ws.project.history.entries.at(-1).text, /Chose the code “fields work in different ways” instead of the words “theories point different ways” \(student 001\)/);
  assert.match(answersUnderHtml(ws, SIMILAR), /you first wrote “theories point different ways”/);
  done();
});

test('one word typed to find a code is not kept', async () => {
  const { ws, id, field, pressOption, done } = await chooseSimilarFor('theories');
  pressOption(SIMILAR);
  ws.addCode(field.value);
  assert.equal(ws.project.firstWords.at(id, SIMILAR), null);
  done();
});

test('the first words follow a renamed or merged code, go with a removed one, and are saved', async () => {
  const { ws, id, field, pressOption, done } = await chooseSimilarFor(OWN);
  pressOption(SIMILAR);
  ws.addCode(field.value);
  ws.project.renameCode(SIMILAR, 'fields differ');
  assert.equal(ws.project.firstWords.at(id, 'fields differ'), OWN);
  ws.project.codeAnswer(ws.answers[1].id, 'other');
  ws.project.mergeCodes('fields differ', 'other');
  assert.equal(ws.project.firstWords.at(id, 'other'), OWN);
  const saved = new Project(JSON.parse(JSON.stringify(ws.project.toJSON())));
  assert.equal(saved.firstWords.at(id, 'other'), OWN);
  ws.project.uncodeAnswer(id, 'other');
  assert.equal(ws.project.firstWords.at(id, 'other'), null);
  done();
});
