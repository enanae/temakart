// Plan 6, week 2: tables a reader can read. The matrix never shows a mark
// that needs explaining, a coded cell opens to its words, the analysis table
// prints a quote once, and what is copied is what the screen shows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { codingScreen, press, settle } from './lib/screen.js';
import { matrixHtml, wireMatrix } from '../src/ui/matrixView.js';
import { analysisTableHtml, wireAnalysisTable } from '../src/ui/analysisTableView.js';
import { codedWordsOf } from '../src/core/frameworkMatrix.js';

const css = fs.readFileSync(new URL('../src/styles/wide-tables.css', import.meta.url), 'utf8');
const FILLER = ' Resten av svaret handler om helt andre ting som ikke hører til koden, og er med for at svaret skal være langt nok til å trenge et sammendrag i matrisen.';
const answers = [
  { id: 'a0', personId: 'p0', question: 'q', text: `Vi delte arbeidet likt.${FILLER}` },
  { id: 'a1', personId: 'p1', question: 'q', text: `Ordene betydde ulike ting.${FILLER}` },
  { id: 'a2', personId: 'p2', question: 'q', text: `Ingenting å melde.${FILLER}` },
];
const FIRST = 'Vi delte arbeidet likt.';
const context = { answers, numbers: new Map([['p0', '001'], ['p1', '002'], ['p2', '003']]), groupNames: [] };

// Student 1: a part with two codes, one of them in the theme. Student 2: a
// charted cell. Student 3: read, with a code outside the theme.
function setUp(project) {
  project.codes.addToSegment('a0', 0, FIRST.length, 'deling');
  project.codes.addToSegment('a0', 0, FIRST.length, 'rettferdig');
  project.codeAnswer('a1', 'deling');
  project.codeAnswer('a2', 'annet');
  const theme = project.categories.create('Samarbeid');
  project.categories.move('deling', theme.id);
  project.matrix.set('p1', 'deling', 'Ordene var ulike');
}

async function framework() {
  const { $, $$, ws, project } = await codingScreen({ method: { id: 'fw', kind: 'gale' }, answers, step: 'Charting into the matrix', setUp });
  const box = document.createElement('div');
  document.body.append(box);
  return { $, $$, ws, project, box };
}

test('matrix: a coded cell without a summary says so and opens to the student’s words; an empty cell is empty', async () => {
  const { ws, box } = await framework();
  box.innerHTML = matrixHtml(ws, context);
  wireMatrix(box, ws, context);
  const rows = [...box.querySelectorAll('tbody tr')];
  assert.equal(rows.length, 3, 'every student read for coding has a row');
  const cell = rows[0].querySelector('button');
  assert.match(cell.textContent, /^no summary yet$/);
  assert.doesNotMatch(box.querySelector('table').textContent, /[–—]/, 'no dash stands for something');
  assert.equal(box.textContent.includes(FIRST), false, 'the words wait behind the cell');
  press(cell);
  assert.equal(cell.getAttribute('aria-expanded'), 'true');
  assert.match(rows[0].nextElementSibling.textContent, /Vi delte arbeidet likt\./);
  assert.doesNotMatch(rows[0].nextElementSibling.textContent, /helt andre ting/, 'only the coded words');
  press(cell);
  assert.equal(rows[0].nextElementSibling, rows[1]);
  assert.equal(rows[2].querySelector('button'), null);
  box.remove();
});

test('charting: the box in use lights its own words, and only while it is in use', async () => {
  const { $, $$ } = await framework();
  assert.equal($$('mark.on').length, 0);
  const field = $('.chartField');
  field.onfocus();
  const row = field.closest('.chartRow');
  assert.equal(row.querySelector('mark.on').textContent, FIRST);
  assert.match($(`#words-${field.id}`).textContent, /^Coded words: Vi delte arbeidet likt\.$/, 'a screen reader hears them');
  field.onblur();
  assert.equal(row.querySelectorAll('mark.on').length, 0);
});

test('a code on the whole answer has the whole answer as its words', async () => {
  const { ws } = await framework();
  assert.deepEqual(codedWordsOf(ws.project, [answers[1]], 'deling'), [{ answerId: 'a1', personId: 'p1', from: 0, to: answers[1].text.length }]);
});

test('analysis table: the quote is printed once with a line per code; the copy says the same without student numbers', async () => {
  const { ws, box } = await framework();
  const draw = () => { box.innerHTML = analysisTableHtml(ws, context); wireAnalysisTable(box, ws, context, draw); };
  draw();
  const shown = box.querySelector('table').textContent;
  assert.equal(shown.split(FIRST).length - 1, 1);
  const [unit] = box.querySelectorAll('tbody');
  assert.equal(unit.querySelectorAll('tr').length, 2);
  assert.match(unit.textContent, /deling[\s\S]*Samarbeid[\s\S]*rettferdig[\s\S]*in no category yet/);
  assert.match(box.querySelector('#tableCount').textContent, /^3 rows from 3 answers/);
  const tick = unit.querySelector('[data-example]');
  tick.checked = true;
  tick.onchange();
  let copied = '';
  Object.defineProperty(globalThis.navigator, 'clipboard', { configurable: true, value: { writeText: async (text) => { copied = text; } } });
  press(box.querySelector('#tableCopy'));
  await settle();
  const lines = copied.split('\n').map((l) => l.split('\t'));
  assert.deepEqual(lines.slice(1, 3), [[FIRST, 'deling', 'Samarbeid'], ['', 'rettferdig', 'in no category yet']]);
  assert.match(copied, /1 example row of 3 in the analysis table\./);
  assert.doesNotMatch(copied, /Student|001/);
  box.remove();
});

test('the matrix scrolls by whole columns, and shows five at a 1366 px laptop', () => {
  assert.match(css, /\.matrixTable\{scroll-snap-type:x mandatory/);
  assert.match(css, /@container \(min-width:900px\)\{\.matrixTable table\{--fit:5\}\}/);
});
