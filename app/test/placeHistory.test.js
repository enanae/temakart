import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PlaceHistory } from '../src/ui/placeHistory.js';

// A browser history with Back, enough for these tests.
function fakeBrowser() {
  const listeners = [];
  const entries = [{ state: null }];
  let at = 0;
  const history = {
    get state() { return entries[at].state; },
    get length() { return entries.length; },
    pushState(state) { entries.splice(at + 1); entries.push({ state }); at++; },
    replaceState(state) { entries[at] = { state }; },
  };
  const target = { addEventListener: (type, fn) => listeners.push(fn) };
  const back = () => { at--; listeners.forEach((fn) => fn({ state: entries[at].state })); };
  const forward = () => { at++; listeners.forEach((fn) => fn({ state: entries[at].state })); };
  return { history, target, back, forward, entries: () => entries.length };
}

function setUp() {
  const browser = fakeBrowser();
  const places = new PlaceHistory(browser);
  const opened = [];
  const showStart = () => { places.newFile(places.file + 1); places.record('start', showStart); opened.push('start'); };
  places.startPage(showStart);
  return { browser, places, opened, showStart };
}

test('the first place takes the page’s own entry, so Back from it leaves the app', () => {
  const { browser, showStart } = setUp();
  showStart();
  assert.equal(browser.entries(), 1);
});

test('each new place adds one entry; drawing the same place again adds none', () => {
  const { browser, places, showStart } = setUp();
  showStart();
  places.newFile(2);
  places.record('step:0', () => {});
  places.record('step:0', () => {});
  places.record('step:1', () => {});
  assert.equal(browser.entries(), 3);
});

test('Back opens the place before, and Forward the one after', () => {
  const { browser, places, opened, showStart } = setUp();
  showStart();
  places.newFile(2);
  places.record('step:0', () => opened.push('step 0'));
  places.record('overview', () => opened.push('overview'));
  browser.back();
  assert.deepEqual(opened.slice(-1), ['step 0']);
  browser.forward();
  assert.deepEqual(opened.slice(-1), ['overview']);
});

test('opening a place on Back records nothing new, so Forward still works', () => {
  const { browser, places, opened, showStart } = setUp();
  showStart();
  places.newFile(2);
  places.record('step:0', () => { places.record('step:0', () => {}); opened.push('step 0'); });
  places.record('step:1', () => opened.push('step 1'));
  browser.back();
  assert.equal(browser.entries(), 3);
  browser.forward();
  assert.deepEqual(opened.slice(-1), ['step 1']);
});

test('Back to the start page leaves the file; Forward to its old steps opens the start page', () => {
  const { browser, places, opened, showStart } = setUp();
  showStart();
  places.newFile(2);
  places.record('step:0', () => opened.push('step 0'));
  browser.back();
  assert.deepEqual(opened.slice(-1), ['start']);
  browser.forward();
  assert.deepEqual(opened.slice(-1), ['start']);
  assert.ok(!opened.includes('step 0'));
});

test('an entry from before a reload opens the start page', () => {
  const { browser, places, opened } = setUp();
  browser.history.replaceState({ place: '7:step:3' });
  places.back('7:step:3');
  assert.deepEqual(opened, ['start']);
});

import { submitsForm } from '../src/ui/submitKey.js';

test('Cmd or Ctrl with Enter in a text box of a form sends it; Enter alone does not', () => {
  const box = { tagName: 'TEXTAREA', form: {} };
  assert.ok(submitsForm({ key: 'Enter', metaKey: true, target: box }));
  assert.ok(submitsForm({ key: 'Enter', ctrlKey: true, target: box }));
  assert.ok(!submitsForm({ key: 'Enter', target: box }));
  assert.ok(!submitsForm({ key: 'Enter', ctrlKey: true, target: { tagName: 'TEXTAREA', form: null } }));
  assert.ok(!submitsForm({ key: 'Enter', ctrlKey: true, target: { tagName: 'INPUT', form: {} } }));
});

// Design round 29, part 4: a reload keeps your place.
test('a reload remembers the project and the place it was on, once', () => {
  const { browser, places } = setUp();
  places.newFile(2, 'project-a');
  places.record('step:3', () => {});
  const reloaded = new PlaceHistory({ history: browser.history, target: browser.target });
  assert.deepEqual(reloaded.left, { session: 'project-a', key: 'step:3' });
  assert.equal(reloaded.takeLeft('project-b'), null);
  assert.equal(reloaded.takeLeft('project-a'), 'step:3');
  assert.equal(reloaded.takeLeft('project-a'), null);
});

test('the start page names no project, so a reload there stays on the start page', () => {
  const { browser, showStart } = setUp();
  showStart();
  const reloaded = new PlaceHistory({ history: browser.history, target: browser.target });
  assert.equal(reloaded.left, null);
});
