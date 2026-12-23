// Design round 27: the overlap of A and B, and the relations as a diagram.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nameLines } from '../src/ui/coding/nameLines.js';
import { overlapHtml, relationsMapHtml } from '../src/ui/coding/relateDrawings.js';

test('the overlap shows the three counts and the three parts as one choice', () => {
  const html = overlapHtml({ onlyA: 31, both: 12, onlyB: 18 }, 'both');
  for (const n of ['31', '12', '18']) assert.match(html, new RegExp(`>${n}<`));
  assert.match(html, /role="radiogroup"/);
  assert.match(html, /aria-checked="true" data-part="both"/);
  assert.match(html, /<svg[^>]*aria-hidden="true"/, 'the buttons carry the words; the drawing is hidden from screen readers');
});

test('an arrow runs from A to B, the way the sentence reads, with its words on it', () => {
  const things = [{ key: 'a', label: 'Time' }, { key: 'b', label: 'Working together' }];
  const html = relationsMapHtml(things, [{ from: 'a', words: 'is a condition of', to: 'b' }], 'b');
  const line = /<line x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)"/.exec(html).slice(1).map(Number);
  // The core is at the middle (0, 0); Time is on the ring, so the arrow ends near the core.
  assert.ok(Math.hypot(line[2], line[3]) < Math.hypot(line[0], line[1]), 'the head is at B');
  assert.match(html, /is a condition of/);
  assert.match(html, /class="relNode core"/);
});

test('nothing is drawn before there is a relation or a core category', () => {
  assert.equal(relationsMapHtml([{ key: 'a', label: 'Time' }], [], null), '');
});

test('a long name breaks between words onto two lines before anything is cut', () => {
  assert.deepEqual(nameLines('Real problems', 19), ['Real problems']);
  assert.deepEqual(nameLines('Language between fields', 19), ['Language between', 'fields']);
  const [, second] = nameLines('Interdisciplinarity as something the students make themselves', 19);
  assert.match(second, /…$/, 'only a name longer than two lines is cut');
});
