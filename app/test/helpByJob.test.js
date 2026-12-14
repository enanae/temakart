// Design round 51 (8 Dec 2026): every Help panel judged by the job it does
// for the person. Help says what the step is for in the method, what the
// computer did on this screen and where it can mislead, the screen's own
// reference text once, and the methods section draft's sentences. How to
// operate a screen and what its marks mean are on the screen itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { helpPartsHtml } from '../src/ui/help.js';
import { COMPUTER_DID, MISLEADS, misleadLine } from '../src/core/computerHelp.js';
import { TOOLS } from '../src/core/methods.js';

const SRC = new URL('../src/', import.meta.url).pathname;
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(path.join(dir, d.name)) : d.name.endsWith('.js') ? [path.join(dir, d.name)] : []));
const sources = files(SRC).map((f) => [path.relative(SRC, f), fs.readFileSync(f, 'utf8')]);

// A stand-in for a screen: elements with data-help or data-computer.
const el = (dataset, innerHTML = '') => ({ dataset, innerHTML });
const scope = (els) => ({ querySelectorAll: (sel) => els.filter((e) => (sel === '[data-help]' ? 'help' in e.dataset : 'computer' in e.dataset)) });

test('a part drawn once per thing is read once in Help', () => {
  const props = 'A property is a characteristic of the category.';
  const parts = helpPartsHtml(scope([el({ help: 'Properties' }, props), el({ help: 'Properties' }, props), el({ help: 'Properties' }, props)]));
  assert.equal(parts.filter((p) => p.includes(props)).length, 1);
});

test('a step’s Help has its parts in one order, and the computer part names only what the screen shows', () => {
  const parts = helpPartsHtml(scope([el({ computer: 'negativeCases' }), el({ help: 'Skip' }, 'x')]), 'Check your categories.', { method: 'phenomenography' }).join('');
  const order = ['This step in phenomenography', 'Computer help here', 'Least typical.', misleadLine('negativeCases')].map((t) => parts.indexOf(t));
  assert.ok(order.every((i, k) => i >= 0 && (k === 0 || i > order[k - 1])), parts);
  assert.ok(!parts.includes('Outliers') && !parts.includes('Suggestions'), 'only the output on this screen');
  assert.match(helpPartsHtml(scope([]), 'Group codes.', { method: 'grounded theory' }).join(''), /None on this step/);
});

test('every computer output a screen marks is explained, with its Can mislead line where it has one', () => {
  for (const [file, text] of sources) {
    for (const m of text.matchAll(/data-computer="([^"$]+)"/g)) {
      for (const id of m[1].split(/\s+/)) assert.ok(COMPUTER_DID[id], `${file}: data-computer="${id}" has no line in COMPUTER_DID`);
    }
  }
  for (const id of Object.keys(MISLEADS)) assert.ok(COMPUTER_DID[id], `${id} can mislead but Help cannot say what it did`);
});

test('Help holds no operating instructions, legends, pointers or banned words', () => {
  // Knowledge in the world (Norman): what a number means and which keys
  // work are shown where they are used; a door, not a sentence, leads on.
  const banned = [/number beside a code/i, /Press codes to choose them/, /You can also drag/, /[↓↑]/, /reads meaning/i, /under Method, Computational tools/, /are under Draft and exports/, /no way kept/];
  const helpTexts = [];
  for (const [file, text] of sources) {
    for (const m of text.matchAll(/data-help="[^"]*"[^>]*>([\s\S]*?)<\/(p|span|div)>/g)) helpTexts.push([file, m[1]]);
  }
  helpTexts.push(...TOOLS.map((t) => ['core/methods.js', t.note ?? '']));
  const route = fs.readFileSync(path.join(SRC, 'core/route.js'), 'utf8');
  for (const m of route.matchAll(/'[^']+': '([^']+)'/g)) helpTexts.push(['core/route.js', m[1]]);
  for (const [file, t] of helpTexts) for (const b of banned) assert.ok(!b.test(t), `${file}: Help text matches ${b}: ${t.slice(0, 120)}`);
});

// 14 Dec (Ane): Help said "None on this step" under Computer help, then
// explained clusters. A control that opens a computer tool (an order to
// choose, a tab, a view) is marked like its output, so Help names it.
test('a control that opens a computer tool makes Help name the tool, never “None”', () => {
  const parts = helpPartsHtml(scope([el({ computer: 'clusters' })]), 'Read the data before coding.', { method: 'the framework method' }).join('');
  assert.ok(parts.includes(`${COMPUTER_DID.clusters[0]}.`), parts);
  assert.ok(!parts.includes('None on this step'), parts);
  for (const [file, mark] of [['ui/coding/familiariseTab.js', "'clusters')"], ['ui/coding/readCodeTab.js', 'data-computer="mostDifferent"'], ['ui/coding/readCodeTab.js', 'data-computer="similar"'], ['map/readingMap.js', 'data-computer="wholeMap"'], ['ui/coding/compareTab.js', 'data-computer="${tool}"']]) {
    assert.ok(sources.find(([f]) => f === file)[1].includes(mark), `${file} marks ${mark}`);
  }
});
