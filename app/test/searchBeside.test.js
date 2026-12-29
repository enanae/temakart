// Design round of 27 Dec 2026, second part: the search of the answers beside
// the answer being coded, opened with the button beside Read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, press, settle } from './lib/screen.js';
import { runSearch } from '../src/ui/coding/answerSearch.js';
import { openPalette } from '../src/ui/palette.js';
import { showMap } from '../src/map/readingMap.js';
import { setHtml, wireSetPanel } from '../src/map/setPanel.js';
import { shownSet } from '../src/map/mapSets.js';

const unit = (degrees) => Float32Array.of(Math.cos(degrees * Math.PI / 180), Math.sin(degrees * Math.PI / 180));

// The answers' made-up vectors turn a degree at a time, so the search,
// at 0 degrees, finds the first ones.
async function searchScreen(method = { id: 'ta', kind: 'reflexive' }) {
  const answers = Array.from({ length: 24 }, (_, i) => ({ text: `Svar ${i}: vi manglet et felles språk. Det tok tid.` }));
  const screen = await codingScreen({ method, answers, step: 'readCode' });
  const { ws } = screen;
  ws.readOne = async () => unit(0);
  ws.vectors = answers.map((_, i) => unit(i));
  ws.variety = { likeSeen: () => 0, markRead() {} };
  ws.render();
  return screen;
}

async function searchFor($, text) {
  $('#answerSearchText').value = text;
  $('#answerSearch').onsubmit({ preventDefault() {} });
  await settle(20);
}

test('the found answers stand beside the answer being coded, and open one after another', async () => {
  const { ws, $, $$ } = await searchScreen();
  const before = ws.current;
  press($('#searchOpen'));
  await searchFor($, 'the groups lacked a common language');
  assert.match($('.searchBeside').textContent, /The 3 most similar to what you typed, among all 24 answers/);
  assert.equal(ws.current, before, 'the answer being coded stays');
  assert.equal($$('.sideTabs [aria-selected="true"]').length, 0);
  assert.ok($('.foundAnswers u.near'), 'the most similar sentence is underlined');

  const row = $('[data-found]');
  const opened = Number(row.dataset.found);
  press(row);
  assert.equal(ws.current, opened);
  assert.ok($('.foundAnswers [aria-current="true"]'), 'the open answer is marked in the list');
  assert.equal($$('[data-code-here]').length, 0, 'nothing to apply before it has a code');
});

test('a sentence typed in the search of steps and codes can be searched for in the answers', async () => {
  const { ws, $ } = await searchScreen();
  HTMLElement.prototype.showModal ??= function showModal() { this.open = true; };
  HTMLElement.prototype.close ??= function close() { this.open = false; };
  openPalette();
  document.querySelector('#paletteField').value = 'the groups lacked a common language';
  document.querySelector('#paletteField').dispatchEvent(new Event('input'));
  press(document.querySelector('#paletteList [role="option"]'));
  await settle(20);
  assert.equal(ws.search.text, 'the groups lacked a common language');
  assert.ok($('.foundAnswers'));
});

test('the code given to one found answer can be applied to the next in the list', async () => {
  const { ws, $ } = await searchScreen();
  press($('#searchOpen'));
  await searchFor($, 'the groups lacked a common language');
  press($('[data-found]'));
  ws.addCode('no common language');
  press($('[data-code-here]'));
  const apply = $('[data-apply]');
  const other = ws.answers[Number(apply.dataset.apply)].id;
  press(apply);
  assert.ok(ws.project.codes.hasCode(other, 'no common language'));
  assert.match(ws.project.history.entries.at(-1).text, /to an answer found by a search/);
});

test('a code on an answer the search did not find is not offered', async () => {
  const { ws, $, $$ } = await searchScreen();
  ws.go(20);
  ws.addCode('something else');
  press($('#searchOpen'));
  await searchFor($, 'common language');
  assert.ok($$('[data-found]').length);
  assert.equal($$('[data-code-here]').length, 0);
});

test('a tab closes the search, and the button brings its answers back', async () => {
  const { $ } = await searchScreen();
  press($('#searchOpen'));
  await searchFor($, 'common language');
  press($('#side-codes'));
  assert.equal($('.searchBeside'), null);
  press($('#searchOpen'));
  assert.ok($('.foundAnswers'));
});

test('the search made beside the answer is the one the map shows', async () => {
  const { ws, $ } = await searchScreen();
  press($('#searchOpen'));
  await searchFor($, 'common language');
  ws.corpus.maps = { ready: () => new Promise(() => {}) };
  showMap(ws, true);
  assert.equal(ws.mapSet, ws.search);
  showMap(ws, false);
  assert.ok($('.foundAnswers'));
});

test('no search while the reliability sample is coded', async () => {
  const { ws, $ } = await searchScreen();
  assert.ok($('#searchOpen'));
  ws.project.coders.sample = { ids: ws.answers.map((a) => a.id) };
  ws.render();
  assert.equal($('#searchOpen'), null);
});

test('on the map each found answer has its own Apply code, and only that answer gets the code', async () => {
  const { ws, screen } = await searchScreen();
  await runSearch(ws, 'common language', () => {});
  ws.mapSet = ws.search;
  const side = screen.appendChild(document.createElement('div'));
  const draw = () => {
    side.innerHTML = setHtml(ws, { meta: () => 'Student' }, shownSet(ws));
    wireSetPanel(side, ws, { choose() {}, redraw: draw, ring() {} });
  };
  draw();
  const applies = () => [...side.querySelectorAll('[data-set-apply]')];
  assert.equal(applies().length, ws.search.found.length);
  assert.ok(applies().every((button) => button.hasAttribute('disabled') && button.textContent === 'Apply code'), 'nothing to apply before a code is typed');

  const field = side.querySelector('#mapCodeField');
  field.value = 'no common language';
  field.oninput();
  assert.ok(applies().every((button) => button.textContent === 'Apply code “no common language”'));

  const first = ws.answers[Number(applies()[0].dataset.setApply)].id;
  press(applies()[0]);
  assert.deepEqual(ws.project.codes.answersWith('no common language'), [first]);
  assert.deepEqual(applies().map((button) => button.textContent), ['Coded “no common language”', ...ws.search.found.slice(1).map(() => 'Apply code “no common language”')]);
});
