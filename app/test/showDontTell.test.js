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
  assert.equal(UNREAD_CELL, '<span class="srOnly">not read yet</span>');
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
