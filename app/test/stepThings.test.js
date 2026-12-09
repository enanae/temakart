// Guidelines round, 8 Dec 2026 (double diamond round 2 lock): the current
// step lists its things in the list of steps; in Pattern detection the
// clusters come first and how they were made follows under them (round 15
// cause 3); the map opens a cluster when pressed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { railThingsHtml } from '../src/ui/stepThings.js';

const read = (p) => fs.readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');

test('Reviewing, Pattern confirmation and Pattern detection list their things', () => {
  const src = read('ui/stepThings.js');
  for (const tab of ['review:', 'challenge:', 'patterns:', 'categories:']) assert.match(src, new RegExp(tab));
});

test('the first thing with work left is the move; none when nothing says how far', () => {
  const thing = (id, left) => ({ id, nameHtml: id, count: '', share: null, colour: null, left, current: false });
  assert.match(railThingsHtml({ label: 'x', things: [thing('a', 0), thing('b', 2)] }), /data-thing="b" data-focus="thing-b" data-next/);
  assert.doesNotMatch(railThingsHtml({ label: 'x', things: [thing('a', null), thing('b', null)] }), /data-next/);
  const on = { ...thing('b', 2), current: true };
  assert.match(railThingsHtml({ label: 'x', things: [thing('a', 0), on, thing('c', 1)] }), /data-thing="c" data-focus="thing-c" data-next/, 'the thing you are on is not the next move (backlog 7.3)');
});

test('a long list shows ten and Show all', () => {
  const things = Array.from({ length: 14 }, (_, k) => ({ id: `t${k}`, nameHtml: `t${k}`, count: '', share: null, left: null }));
  const html = railThingsHtml({ label: 'x', things });
  assert.equal((html.match(/data-thing=/g) ?? []).length, 10);
  assert.match(html, /Show all 14/);
});

test('in Pattern detection the clusters come before the settings and stability', () => {
  const src = read('ui/computerTools/groupsPart.js');
  assert.ok(src.indexOf('<div id="ctResult"></div>\n    <details class="ctSettings"') > 0, 'result before the settings fold');
  assert.ok(src.indexOf('class="ctGroupsAndMap"') < src.indexOf('class="ctHowMade"'), 'clusters before how they were made');
  assert.match(src, /onPick/);
});

// Journey walk (8 Dec, cause 2): the list of things fits the room the side
// list leaves, cut halfway through a thing so the cut shows there is more.
test('the list of things is cut halfway through a thing, within the room', async () => {
  const { cutHeight } = await import('../src/ui/stepThings.js');
  assert.equal(cutHeight([30, 30, 30, 30], 80), 75);
  assert.equal(cutHeight([30, 30, 30, 30], 44), 42);
  assert.equal(cutHeight([30, 30, 30, 30], 20), 42, 'never less than one thing and the top of the next');
  assert.equal(cutHeight([30], 10), 30);
});
