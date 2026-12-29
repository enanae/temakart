// Writing up on one page (29 Dec 2026; backlog 15.1, 15.3, 15.4, 14.3, 14.4):
// sentences are pressed to quote them, a quote opens where it stands, and the
// answer of a quote has a way back to the text.
import test from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, press } from './lib/screen.js';

const TEXT = 'Vi delte arbeidet. Ingen bestemte det. To av oss gjorde alt.';
const answers = [[1, TEXT], [2, 'Det var et stort lag. Vi snakket sammen.']].map(([person, text]) => ({ person, text }));
const twoThemes = (project) => {
  for (const [code, name] of [['deling', 'Arbeid'], ['størrelse', 'Lag']]) {
    for (const id of ['a0', 'a1']) project.codes.add(id, code);
    project.categories.putIn(project.categories.create(name), code);
  }
};
const open = (step = 'Writing up') => codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers, step, setUp: twoThemes });
const type = (field, text) => { field.value = text; field.selectionStart = field.selectionEnd = text.length; field.dispatchEvent(new Event('input', { bubbles: true })); };
const words = (el) => el.textContent.replace(/\s+/g, ' ').trim();
const sideSentence = ($$, start) => $$('#reportSide .sentence').find((s) => s.textContent.startsWith(start));
const theme = (ws, name) => ws.project.categories.categories.find((c) => c.name === name);

test('pressing a sentence quotes that sentence where the person was writing', async () => {
  const { $, $$, ws } = await open();
  type($('[data-para]'), 'Ingen valgte det. En student sier:');
  press(sideSentence($$, 'Ingen'));
  assert.equal(words($('.quoteFold')), '“Ingen bestemte det.” (Student 001)');
  assert.deepEqual($$('[data-para]').map((a) => a.value), ['Ingen valgte det. En student sier:', '']);
  assert.equal(ws.reportCaret.k, 2, 'the writing goes on after the quote');
  assert.equal(sideSentence($$, 'Ingen').getAttribute('aria-pressed'), 'true');
});

test('sentences of one answer pressed in a row are one quote, with […] where words are left out', async () => {
  const { $, $$, ws } = await open();
  press(sideSentence($$, 'Vi delte'));
  press(sideSentence($$, 'To av'));
  assert.equal($$('.quoteFold').length, 1);
  assert.equal(words($('.quoteFold')), '“Vi delte arbeidet. […] To av oss gjorde alt.” (Student 001)');
  assert.equal(ws.project.quotes.size, 1);
});

test('with writing between them they are two quotes', async () => {
  const { $$, ws } = await open();
  press(sideSentence($$, 'Vi delte'));
  type($$('[data-para]').at(-1), 'Senere i svaret:');
  press(sideSentence($$, 'To av'));
  assert.equal($$('.quoteFold').length, 2);
  assert.equal(ws.project.quotes.size, 2);
});

test('a quote opens where it stands, and its sentences are added or left out there', async () => {
  const { $, $$, ws } = await open();
  press(sideSentence($$, 'Ingen'));
  press($('.quoteFold'));
  const inOpened = (start) => $$('.quoteOpened .sentence').find((s) => s.textContent.startsWith(start));
  assert.equal(inOpened('Ingen').getAttribute('aria-pressed'), 'true');
  press(inOpened('Vi delte'));
  press(inOpened('Ingen'));
  press($('[data-fold-quote]'));
  assert.equal(words($('.quoteFold')), '“Vi delte arbeidet.” (Student 001)');
  press($('.quoteFold'));
  press(inOpened('Vi delte'));
  assert.equal(ws.project.quotes.quotes[0].to, 'Vi delte arbeidet.'.length, 'the last sentence stays');
});

test('a quote changed in one theme keeps its words in the other', async () => {
  const { $, $$, ws } = await open();
  press(sideSentence($$, 'Ingen'));
  press($$('[data-theme-in]')[1]);
  press(sideSentence($$, 'Ingen'));
  press($('.quoteFold'));
  press($$('.quoteOpened .sentence')[2]);
  press($$('[data-theme-in]')[0]);
  assert.equal(words($('.quoteFold')), '“Ingen bestemte det.” (Student 001)');
  assert.equal(ws.project.quotes.size, 2);
});

test('a quote removed from the text is gone from the report, and the paragraph is whole again', async () => {
  const { $, $$, ws } = await open();
  type($('[data-para]'), 'Først.');
  press(sideSentence($$, 'Ingen'));
  type($$('[data-para]').at(-1), 'Så.');
  press($('.quoteFold'));
  press($('[data-unplace]'));
  assert.equal(ws.project.quotes.size, 0);
  assert.equal($$('[data-para]').length, 1);
});

test('a quote chosen before the writing goes back to the chosen quotes', async () => {
  const { $, $$, ws } = await open();
  const { id, personId } = ws.answers[0];
  ws.project.quotes.add({ answerId: id, personId, from: 0, to: 18, theme: theme(ws, 'Arbeid').id });
  ws.render();
  press($('[data-place]'));
  assert.equal($$('[data-place]').length, 0);
  press($('.quoteFold'));
  press($('[data-unplace]'));
  assert.equal($$('[data-place]').length, 1);
});

test('the answer of a quote has a way back to the text', async () => {
  const { $, $$, ws } = await open();
  type($('[data-para]'), 'Her skriver jeg.');
  press(sideSentence($$, 'Ingen'));
  press($('.quoteFold'));
  press($('.quoteOpened [data-open]'));
  assert.equal(ws.tab, 'code');
  assert.equal($('#backToWriting').textContent, '← Back to Writing up');
  press($('#backToWriting'));
  assert.equal(ws.routeNav.step.label, 'Writing up');
  assert.equal($('#backToWriting'), null);
  assert.equal($('[data-para]').value, 'Her skriver jeg.');
});

test('a quote chosen beside a definition is taken back on the same button', async () => {
  const { $, $$, ws } = await open('Defining and naming themes');
  const button = () => $$('[data-quote-answer]')[0];
  press(button());
  assert.equal(button().textContent, 'Remove the quote');
  press(button());
  assert.equal(button().textContent, 'Use as quote');
  assert.equal(ws.project.quotes.size, 0);
});

test('a workspace another one has taken the place of neither draws nor saves', async () => {
  const { $, $$, ws } = await open();
  type($('[data-para]'), 'Skrevet.');
  const stored = () => JSON.stringify(Object.keys(localStorage).map((k) => localStorage.getItem(k)));
  const kept = stored();
  ws.leave();
  theme(ws, 'Arbeid').analysis = [];
  ws.changed();
  ws.showOverview();
  assert.equal(stored(), kept);
  assert.equal($$('[data-para]')[0].value, 'Skrevet.');
});

test('a memo used in the text can be used again once its words are gone', async () => {
  const { $, ws } = await open();
  ws.project.writeMemo({ kind: 'project', ref: null }, 'Det skjer gradvis.', 'the project');
  ws.reportSideView = 'memos';
  ws.render();
  press($('[data-use-memo]'));
  assert.equal($('[data-use-memo]'), null);
  type($('[data-para]'), 'Egne ord.');
  assert.ok($('[data-use-memo]'));
});

test('Ctrl+Home and Ctrl+End go to the beginning and the end of the whole text, over the quotes', async () => {
  const { $$ } = await open();
  press(sideSentence($$, 'Ingen'));
  const press2 = (key, field) => field.dispatchEvent(Object.assign(new Event('keydown', { bubbles: true, cancelable: true }), { key, ctrlKey: true }));
  press2('Home', $$('[data-para]').at(-1));
  assert.equal(document.activeElement.dataset.k, '0');
  press2('End', $$('[data-para]')[0]);
  assert.equal(document.activeElement.dataset.k, '2');
});
