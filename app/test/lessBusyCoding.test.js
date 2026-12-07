// Coding screen walk 2026-12-06 (option A with C's page tabs): the coding
// screen shows one interview text in full. The same student's other
// answers are page tabs, similar answers are cut to their closest
// sentence, and only one move button is filled.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../src/ui/coding/readCodeTab.js', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');

test('the same student\'s answers are page tabs, not full texts', () => {
  assert.match(src, /class="pageTabs" aria-label="This student's answers"/, 'kept on a narrow list of short answers');
  assert.ok(src.includes("tab('student', `This student"), 'design round 39: the whole account is a side-panel tab');
  assert.ok(src.includes("similarInRow ? pageTabs(ws) : ''"), 'no page tabs where the side panel shows');
  assert.match(src, /aria-current="page"/);
  assert.doesNotMatch(src, /Same person, \$\{/);
});

test('similar answers are clipped around an underlined sentence', () => {
  assert.match(src, /class="t clip">\$\{nearHtml\(/);
  assert.match(src, /shownHtml\(ws\.project, item, decorate\)/, 'placeholders still apply in the cut text');
  assert.match(css, /\.card \.clip\{[^}]*max-height/);
});

test('only the move used last is filled', () => {
  const moves = src.slice(src.indexOf('id="nextInOrder"') - 80, src.indexOf('id="mostDifferent"') + 20);
  assert.doesNotMatch(moves, /class="btn go"/);
  assert.match(moves, /lastMove === 'different' \? '' : ' go'/);
  assert.match(moves, /lastMove === 'different' \? ' go' : ''/);
});

test('the key help is one line', () => {
  const line = src.match(/id="codeKeys">([^<]*)</)[1];
  assert.ok(line.length < 90, line);
});
