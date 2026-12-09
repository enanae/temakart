// Round 5, S5: the step header has one filled dark-blue button (Next). The
// project buttons and the de-identify reminder use other styles.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { projectButtonsHtml } from '../src/ui/projectBar.js';

const goButtons = (html) => [...html.matchAll(/<button class="([^"]*)"/g)].filter(([, c]) => /\bgo\b/.test(c));

test('the project buttons have no filled main button', () => {
  assert.deepEqual(goButtons(projectButtonsHtml()), []);
});

test('the project buttons are one group, with no Project button (design round 24)', () => {
  const html = projectButtonsHtml();
  assert.doesNotMatch(html, /id="projectMenu"/);
  for (const id of ['methodButton', 'memosToggle', 'historyToggle', 'outputsToggle']) assert.match(html, new RegExp(`id="projectButtons"[^>]*>[\\s\\S]*id="${id}"`));
});

test('the de-identify reminder is not drawn as a main button', () => {
  const src = fs.readFileSync(new URL('../src/ui/shownText.js', import.meta.url), 'utf8');
  assert.equal(goButtons(src.slice(src.indexOf('id="deidGo"') - 60, src.indexOf('id="deidGo"') + 10)).length, 0);
});

test('the top bar holds no Project button; the overview does (design round 24)', () => {
  const page = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /id="topProject"/);
  const css = fs.readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  assert.match(css, /\.work\.atHome \.stepMoves \.projectBox\{display:block\}/);
});
