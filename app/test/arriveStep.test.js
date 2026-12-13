// Design round 70 (Lane D, arriving on a step): every way into a step from
// the step row (a step, Next, Again) arrives the same way: page at its top,
// focus kept on what was pressed or on the title, the arrival said.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { arriveAt, wireRoute } from '../src/ui/routeBar.js';

test('every step press in the step row arrives the same way: the step opens, its arrival is said', () => {
  const { document } = parseHTML(`<div id="work"><p id="announce"></p><span id="stepOf">Step 2 of 3</span><h2 id="stepName" tabindex="-1">Coding</h2>
    <button class="routeStep" data-step="0">De-identify</button><button class="routeStep" data-step="1" aria-current="step">Coding</button><button class="routeStep" data-step="2">Themes</button>
    <button id="routeToggle">Overview</button><button id="nextStep">Next step</button></div>`);
  globalThis.document = document;
  const work = document.getElementById('work');
  const opened = [];
  const names = ['De-identify', 'Coding', 'Themes'];
  wireRoute(work, (at) => { opened.push(at); document.getElementById('stepName').textContent = names[at]; document.getElementById('stepOf').textContent = `Step ${at + 1} of 3`; });
  document.querySelector('[data-step="2"]').click();
  assert.deepEqual(opened, [2]);
  assert.equal(document.getElementById('announce').textContent, 'Step 3 of 3, Themes.');
  document.getElementById('nextStep').click();
  assert.deepEqual(opened, [2, 2], 'Next goes to the step after the current one');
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
