// Lane A, A6 (9 Dec 2026), guideline 0 "Show, don't tell": the group
// tables' key is drawn with the strip's own marks, a cell with nobody read
// shows only its hatched strip, and the empty concordance pane shows pale
// concordance lines instead of a sentence. Screen readers keep the words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stripKeyHtml, UNREAD_CELL, STRIP_KEY } from '../src/ui/groupStrip.js';
import { sourceOf } from './sourceText.js';

test('the strip key is drawn with marks and keeps the sentence for screen readers', () => {
  const html = stripKeyHtml();
  for (const kind of ['has', 'no', 'unread']) assert.match(html, new RegExp(`class="${kind}"`));
  assert.ok(html.includes(`<span class="srOnly">${STRIP_KEY}</span>`));
});

test('a cell with nobody read says so only to screen readers', () => {
  assert.equal(UNREAD_CELL, '<span class="srOnly">not opened for coding yet</span>');
  for (const file of ['ui/coding/compareTab.js', 'ui/reportProducts.js']) {
    const src = sourceOf(file);
    assert.match(src, /UNREAD_CELL/);
    assert.doesNotMatch(src, /'not read yet'/);
    assert.match(src, /stripKeyHtml\(\)/);
  }
});

test('the empty concordance pane shows pale lines, not a sentence', () => {
  const src = sourceOf('ui/concordancePanel.js');
  assert.match(src, /kwicGhostHtml\(st\.coding\)/);
  assert.match(src, /class="ghostLine" aria-hidden="true"/);
});

test('agreement per code is drawn on one scale with Krippendorff’s lines', async () => {
  const { alphaRowsSvg } = await import('../src/ui/coding/helpDrawings.js');
  const svg = alphaRowsSvg([{ name: 'time', alpha: 0.72 }, { name: 'own growth', alpha: 0.5 }, { name: 'none', alpha: null }]);
  assert.equal((svg.match(/class="hdMe"/g) || []).length, 2);
  assert.match(svg, /time 0\.720; own growth 0\.500/);
  assert.equal(alphaRowsSvg([{ name: 'one', alpha: 0.9 }]), '', 'one code: the overall scale already shows it');
  assert.match(sourceOf('ui/coding/codersTab.js'), /alphaRowsSvg\(a\.codes/);
});

test('the cluster Help shows the two ways and the rerun as pictures, with fewer words', async () => {
  const { clusterWaysSvg, rerunSvg } = await import('../src/ui/coding/helpDrawings.js');
  assert.match(clusterWaysSvg(), /class="hdLoose"/);
  assert.match(rerunSvg(), /class="hdRing"/);
  const src = sourceOf('ui/computerTools/groupsPart.js');
  const help = src.slice(src.indexOf('const HELP = {'), src.indexOf('};', src.indexOf('const HELP = {')));
  const words = help.split(/\s+/).length;
  assert.ok(words <= 240, `cluster Help has ${words} words (was 357 before A6)`);
});
