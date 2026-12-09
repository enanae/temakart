// Design round 74 (Lane D, sound): no sound anywhere; a reading that finishes
// while the tab is in the background shows as "Ready" in the tab title.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { titleFor } from '../src/ui/tabTitle.js';

test('the tab title starts with Ready only while the person is away', () => {
  assert.equal(titleFor('Coding', true), 'Ready · Coding · temakart');
  assert.equal(titleFor('Coding', false), 'Coding · temakart');
});

test('the finished reading marks the tab', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /meaningReady\(\)\);[^\n]*\n\s*readyWhileAway\(\);/);
});

test('the app makes no sound', () => {
  const walk = (dir) => readdirSync(dir).flatMap((name) => {
    const path = new URL(name, dir);
    return statSync(path).isDirectory() ? walk(new URL(`${name}/`, dir)) : name.endsWith('.js') ? [path] : [];
  });
  for (const file of walk(new URL('../src/', import.meta.url))) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), /new Audio\(|AudioContext|navigator\.vibrate|new Notification\(/, String(file));
  }
});
