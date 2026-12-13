// Design round 75 (backlog 1.4): the similar-answers meter shows only on a
// screen where something waits for it, so a screen without it reads as ready.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { waitsHere, WAITING_HERE, computerMeter } from '../src/ui/computerMeter.js';
import { WAITS } from '../src/ui/computerWait.js';

const docWith = (found) => ({ querySelector: (s) => (s === WAITING_HERE && found ? {} : null) });

test('a screen waits when it holds a waiting line or a greyed waiting tool', () => {
  assert.equal(waitsHere(docWith(true)), true);
  assert.equal(waitsHere(docWith(false)), false);
  assert.match(WAITING_HERE, /\[data-meaning-status\]/);
  assert.ok(WAITING_HERE.includes(`title^="${WAITS}"`), 'greyed tools carry the waiting words as their title');
});

test('the meter is placed on every show, and "ready" only where it was in sight', () => {
  const page = (waiting) => {
    const { document, window } = parseHTML(`<body><div id="privacy"><p id="howText"></p></div><main id="screen">${waiting ? '<p data-meaning-status>Waits</p>' : ''}</main></body>`);
    globalThis.document = document;
    globalThis.MutationObserver = window.MutationObserver ?? class { observe() {} };
    return document;
  };
  let document = page(true);
  const meter = computerMeter(document.getElementById('privacy'));
  const button = document.getElementById('computerMeter');
  meter.modelStarting();
  assert.equal(button.hidden, false, 'a waiting line is on screen: the meter shows');
  assert.match(button.textContent.trim(), /^Finding similar answers: /);
  meter.neighbours(1, 1);
  assert.equal(button.hidden, false, '"ready" stays where the meter was in sight');
  assert.equal(button.textContent.trim(), 'Similar answers ready');
  document = page(false);
  const quiet = computerMeter(document.getElementById('privacy'));
  const second = document.querySelector('#computerMeter');
  quiet.modelStarting();
  assert.equal(second.hidden, true, 'nothing waits on this screen: no meter');
  quiet.neighbours(1, 1);
  assert.equal(second.hidden, true, 'and no "ready" where it was not in sight');
});
