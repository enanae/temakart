// Design rounds 64 and 65 (Lane D, 9 Dec 2026): moving through answers
// and applying codes. Held keys move one answer; Back names where it goes;
// the cursor stays in the code field, so a code starting with J, K or D
// can never move you to another answer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sourceOf } from './sourceText.js';

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');

test('a held move key moves one answer: key repeat is ignored', () => {
  assert.match(read('../src/ui/coding/readCodeTab.js'), /const action = KEYS\[event\.key\.toLowerCase\(\)\];\s*if \(!action\) return;\s*event\.preventDefault\(\);[^]*?if \(event\.repeat\) return;/);
  const familiarise = read('../src/ui/coding/familiariseTab.js');
  assert.equal(familiarise.match(/\(k === 'j' \|\| k === 'k'\) && event\.repeat/g)?.length, 2, 'both Familiarisation views');
});

test('Back is named after the student it returns to', () => {
  assert.match(read('../src/ui/coding/readCodeTab.js'), /aria-label="Back to \$\{esc\(name\)\}"/);
});

test('after a code is applied the cursor stays in the code field', () => {
  const source = sourceOf('ui/coding/codingWorkspace.js');
  const addCode = source.slice(source.indexOf('  addCode(name'), source.indexOf('  applyCode('));
  assert.match(addCode, /this\.focusNext\('codeField'\)/);
  assert.doesNotMatch(addCode, /focusNext\('quote'\)/);
});

test('a new answer marks the student line where the eye starts', () => {
  assert.match(sourceOf('ui/coding/codingWorkspace.js'), /if \(fresh\) cueMotion\('#tabBody \.answer \.meta'\)/);
});
