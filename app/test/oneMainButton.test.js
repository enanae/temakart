// Round 5, S5: the step header has one filled dark-blue button (Next). The
// project buttons and the de-identify reminder use other styles.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { projectButtonsHtml } from '../src/ui/projectBar.js';
import { allCss } from './lib/css.js';
import { parseHTML } from 'linkedom';

const goButtons = (html) => [...html.matchAll(/<button class="([^"]*)"/g)].filter(([, c]) => /\bgo\b/.test(c));

test('the project buttons have no filled main button', () => {
  assert.deepEqual(goButtons(projectButtonsHtml()), []);
});

test('the project buttons are one group, with no Project button (design round 24)', () => {
  const { document } = parseHTML(`<div id="host">${projectButtonsHtml()}</div>`);
  assert.equal(document.getElementById('projectMenu'), null);
  const group = document.getElementById('projectButtons');
  assert.deepEqual(['methodButton', 'memosToggle', 'historyToggle', 'outputsToggle'].filter((id) => !group.querySelector(`#${id}`)), []);
});

// The de-identify reminder button (deidGo) is gone since De-identify became
// step 1 of every route, so its test went with it (13 Dec, plan 2 C6).

test('the top bar holds no Project button; the overview does (design round 24)', () => {
  const { document } = parseHTML(fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8'));
  assert.equal(document.getElementById('topProject'), null);
  const css = allCss();
  assert.match(css, /\.work\.atHome \.stepMoves \.projectBox\{display:block\}/);
});
