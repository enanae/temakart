// Design rounds 64 and 65 (Lane D, 9 Dec 2026): moving through answers
// and applying codes. Held keys move one answer; Back names where it goes;
// the cursor stays in the code field, so a code starting with J, K or D
// can never move you to another answer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, madeUp, key, settle, animations } from './lib/screen.js';

const coding = () => codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers: madeUp(), step: 'Coding' });

test('a held move key moves one answer: key repeat is ignored', async () => {
  const { ws } = await coding();
  const first = ws.current;
  key('j', document.body, { repeat: true });
  assert.equal(ws.current, first, 'a repeat from a held key does not move');
  key('j', document.body);
  assert.notEqual(ws.current, first);
  // Familiarisation, one question at a time: the same.
  const answers = [1, 2, 3, 4].flatMap((person) => [1, 2].map((question) => ({ person, question, text: `Svar ${person}.${question} om samarbeid.` })));
  const fam = await codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers, step: 'Familiarisation' });
  const at = () => fam.$('#tabBody').textContent.match(/Question \d+ of \d+/)[0];
  key('j', document.body, { repeat: true });
  assert.equal(at(), 'Question 1 of 2');
  key('j', document.body);
  assert.equal(at(), 'Question 2 of 2');
});

test('Back is named after the student it returns to', async () => {
  const { $ } = await coding();
  key('j', document.body);
  assert.match($('#back').getAttribute('aria-label'), /^Back to Student \d{3}$/);
});

test('after a code is applied the cursor stays in the code field', async () => {
  const { $, ws } = await coding();
  const field = $('#codeField');
  field.focus();
  field.value = 'tid';
  field.closest('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await settle(40);
  assert.deepEqual(ws.project.codes.codesOf(ws.answers[ws.current].id), ['tid']);
  assert.equal(document.activeElement.id, 'codeField');
});

test('what the person is typing stays when the computer finishes and the screen is drawn again', async () => {
  const { $, ws } = await coding();
  $('#codeField').focus();
  $('#codeField').value = 'waiting for';
  ws.useMeaning = () => {};
  ws.meaningReady();
  assert.equal($('#codeField').value, 'waiting for');
  // In quantitative content analysis the question about a new name stays too.
  const quant = await codingScreen({ method: { id: 'quant', kind: 'krippendorff' }, answers: madeUp(), step: 'Code all answers' });
  quant.$('#codeField').value = 'a new name';
  quant.$('#newCode').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  assert.ok(quant.$('#addToCodebook'));
  quant.ws.useMeaning = () => {};
  quant.ws.meaningReady();
  assert.ok(quant.$('#addToCodebook'), 'the question is still there');
  quant.$('#addToCodebook').onclick();
  assert.deepEqual(quant.ws.project.codes.codesOf(quant.ws.answers[quant.ws.current].id), ['a new name']);
});

test('a new answer marks the student line where the eye starts', async () => {
  const { $ } = await coding();
  animations.length = 0;
  key('j', document.body);
  await settle(40);
  assert.ok(animations.some((a) => a.element === $('#tabBody .answer .meta')), 'the student line moves');
});
