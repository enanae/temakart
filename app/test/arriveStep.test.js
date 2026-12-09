// Design round 70 (Lane D, arriving on a step): every way into a step from
// the step row (a step, Next, Again) arrives the same way: page at its top,
// focus kept on what was pressed or on the title, the arrival said.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { arriveAt } from '../src/ui/routeBar.js';

const src = readFileSync(new URL('../src/ui/routeBar.js', import.meta.url), 'utf8');

test('every step press in the step row goes through arriveAt', () => {
  const wire = src.slice(src.indexOf('export function wireRoute'));
  assert.doesNotMatch(wire.slice(0, wire.indexOf('\n}\n')), /onStep\(Number/);
  assert.match(wire, /const go = \(at\) => arriveAt\(container, onStep, at\)/);
});

test('the arrival is said with the step number and name, before what the step itself said', () => {
  const nodes = {
    '#announce': { textContent: 'old' },
    '#stepOf': { textContent: 'Step 4 of 8' },
    '#stepName': { textContent: 'Generating initial themes', focus() { globalThis.document.activeElement = this; } },
  };
  const container = { querySelector: (s) => nodes[s] ?? null, contains: () => true };
  globalThis.document = { activeElement: null, body: {}, getElementById: () => null };
  arriveAt(container, () => { nodes['#announce'].textContent = 'Answer from student 3.'; }, 3);
  assert.equal(nodes['#announce'].textContent, 'Step 4 of 8, Generating initial themes. Answer from student 3.');
  assert.equal(globalThis.document.activeElement, nodes['#stepName'], 'nothing kept focus: the title takes it');
});
