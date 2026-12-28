// Guidelines round, 8 Dec 2026 (double diamond round 2 lock): the current
// step lists its things in the list of steps; in Pattern detection the
// clusters come first and how they were made follows under them (round 15
// cause 3); the map opens a cluster when pressed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Project } from '../src/core/project.js';
import { renderFlaggedTab } from '../src/ui/coding/flaggedTab.js';
import { railThingsHtml, stepThingsOf } from '../src/ui/stepThings.js';

const read = (p) => fs.readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');

test('Placing accounts, Pattern confirmation and Pattern detection list their things; steps on themes list them beside the work', () => {
  const src = read('ui/stepThings.js');
  for (const tab of ['review:', 'challenge:', 'patterns:']) assert.match(src, new RegExp(tab));
  for (const tab of ['categories:', 'report:']) assert.doesNotMatch(src, new RegExp(`^  ${tab}`, 'm'), 'one list of themes on a screen (backlog 7.8)');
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

// Issue 517: the list came only once the answers were embedded, and pushed
// the later steps down under the pointer, so a press on one was lost.
test('Negative cases lists the same codes, with the same one marked, before and after the answers are embedded', () => {
  const project = new Project();
  project.chooseMethod({ id: 'own', called: 'categories', help: 'after', label: 'own' });
  project.codes.add('a1', 'time');
  project.codes.add('a2', 'time');
  project.codes.add('a2', 'cost');
  const ws = {
    project,
    tab: 'challenge',
    routeNav: { step: { tool: 'negativeCases' }, steps: [] },
    answers: [{ id: 'a1' }, { id: 'a2' }],
    studentOf: (id) => id,
    meaningStatus: { slot: () => '' },
    hasMeaning: false,
  };
  renderFlaggedTab({ innerHTML: '' }, ws);
  const waiting = railThingsHtml(stepThingsOf(ws));
  assert.match(waiting, /data-thing="code:time"[^>]*aria-current="true"/);
  assert.match(waiting, /data-thing="code:cost"/);
  ws.hasMeaning = true;
  assert.equal(railThingsHtml(stepThingsOf(ws)), waiting);
});
