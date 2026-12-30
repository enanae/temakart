// 29 Dec 2026 (backlog 23.5): while a new code is typed, the codes the person
// has that are most like it are listed after the typed words, and Enter still
// applies what was typed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, key, settle } from './lib/screen.js';
import { attachCodeSuggest } from '../src/ui/codeSuggest.js';

const STOPPED = 400;

async function fieldWith(similarTo, options = {}) {
  await codingScreen({ method: { id: 'ta', kind: 'codebook' }, answers: [{ text: 'Det tok tid.' }], step: 'readCode' });
  const holder = document.createElement('div');
  holder.innerHTML = '<input>';
  document.body.append(holder);
  const field = holder.querySelector('input');
  attachCodeSuggest(field, ['takes time', 'teamwork'], { similarTo, similarLabel: 'Similar codes you have', ...options });
  field.focus();
  const type = (text) => { field.value = text; field.dispatchEvent(new window.Event('input', { bubbles: true })); };
  return { field, type, list: () => holder.querySelector('.codeSuggest') };
}

test('similar codes come under their own heading once the typing stops, and none is chosen', async () => {
  const asked = [];
  const { field, type, list } = await fieldWith(async (typed) => { asked.push(typed); return ['takes time']; });
  type('slow');
  type('slow work');
  assert.ok(list().hidden, 'nothing before the person has written their own words');
  await settle(STOPPED);
  assert.deepEqual(asked, ['slow work']);
  assert.match(list().textContent, /^Similar codes you have\s*takes time$/);
  key('Enter', field);
  assert.equal(field.value, 'slow work');
});

test('the arrow keys reach a similar code, and Enter takes it', async () => {
  const { field, type } = await fieldWith(async () => ['takes time']);
  type('slow work');
  await settle(STOPPED);
  key('ArrowDown', field);
  key('Enter', field);
  assert.equal(field.value, 'takes time');
});

test('after Esc or Enter no similar codes come', async () => {
  const { field, type, list } = await fieldWith(async () => ['takes time']);
  type('slow work');
  key('Escape', field);
  await settle(STOPPED);
  assert.ok(list().hidden);
});

test('codes already in the list keep their place when the similar codes come', async () => {
  const { type, list } = await fieldWith(async () => ['teamwork'], { ownLabel: 'New code, in your own words' });
  const names = () => [...list().querySelectorAll('[role="option"]')].map((li) => li.firstChild.textContent);
  type('takes');
  assert.deepEqual(names(), ['takes time']);
  await settle(STOPPED);
  assert.deepEqual(names(), ['takes time', 'takes', 'teamwork']);
});
