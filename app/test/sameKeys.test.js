// Round 4, snag R10: a key means the same thing in every step. J moves on,
// K goes back, D opens the most different answer and S the next similar
// one. Each screen keeps its own key table, so this test reads them all.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const MEANING = { j: 'next', k: 'back', d: 'mostDifferent', s: 'nextSimilar' };
const SCREENS = {
  'ui/readTab.js': { nextUnread: 'next', back: 'back', nextSimilar: 'nextSimilar' },
  'ui/coding/readCodeTab.js': { nextInOrder: 'next', back: 'back', mostDifferent: 'mostDifferent' },
  'ui/coding/codersTab.js': { walkNext: 'next', walkPrev: 'back' },
};

function keyTable(file) {
  const source = fs.readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
  const table = source.match(/const KEYS = \{([^}]*)\}/)[1];
  return Object.fromEntries([...table.matchAll(/(\w+): '(\w+)'/g)].map(([, key, action]) => [key, action]));
}

for (const [file, meanings] of Object.entries(SCREENS)) {
  test(`${file}: every move key means what it means elsewhere`, () => {
    for (const [key, action] of Object.entries(keyTable(file))) {
      if (!(action in meanings)) continue; // a key for this screen alone, such as 1, 2, 3
      assert.equal(meanings[action], MEANING[key], `${key} opens ${action}`);
    }
  });
}

test('no screen keeps B for Back', () => {
  for (const file of Object.keys(SCREENS)) assert.equal(keyTable(file).b, undefined, file);
});
