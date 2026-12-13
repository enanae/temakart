// Laptop review 5 (9 Dec 2026): keys reach what scrolls, and a focused row
// stays in view once its list is bounded.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { fitLists } from '../src/ui/bench.js';
import { reachLineByKeys } from '../src/ui/routeLine.js';

// The focused-row test is a behaviour test in scrollLists.test.js.
test('a long list with nothing to Tab to becomes one Tab stop; one with a button in it does not', () => {
  const { document } = parseHTML('<div id="box"><ul class="codeRows" id="plain"><li>working together</li></ul><ul class="codeRows" id="buttons"><li><button>x</button></li></ul></div>');
  globalThis.matchMedia = () => ({ matches: true });
  globalThis.window = { scrollY: 0, innerHeight: 768 };
  globalThis.location = { hash: '#coding' };
  globalThis.document = document;
  for (const list of document.querySelectorAll('ul')) {
    Object.defineProperties(list, { scrollHeight: { value: 2000 }, clientHeight: { value: 400 } });
    list.getClientRects = () => [1];
    list.getBoundingClientRect = () => ({ top: 300, bottom: 2300 });
  }
  fitLists(document.getElementById('box'));
  assert.equal(document.getElementById('plain').getAttribute('tabindex'), '0');
  assert.equal(document.getElementById('buttons').getAttribute('tabindex'), null);
});

test('a step line that scrolls sideways with nothing to Tab to is one Tab stop, and stops being one when it fits', () => {
  const { document } = parseHTML('<div id="box"><ol class="routeLine across"><li>Step</li></ol></div>');
  const line = document.querySelector('.routeLine');
  let wide = 900;
  Object.defineProperties(line, { scrollWidth: { get: () => wide }, clientWidth: { value: 600 } });
  reachLineByKeys(document.getElementById('box'));
  assert.equal(line.getAttribute('tabindex'), '0');
  wide = 600;
  reachLineByKeys(document.getElementById('box'));
  assert.equal(line.getAttribute('tabindex'), null);
});
