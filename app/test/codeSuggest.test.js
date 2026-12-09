// The code field's own list replaces the browser's datalist, which opened
// over the help text and mixed the browser's autofill (such as a person's
// name) into the codes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { matchingCodes, closeCodes } from '../src/ui/codeSuggest.js';

const names = ['teamwork', 'language of other fields', 'mixed-discipline group', 'Team roles'];

test('an empty field shows no list, unless the whole list is asked for', () => {
  assert.deepEqual(matchingCodes(names, ''), []);
  assert.deepEqual(matchingCodes(names, '  '), []);
  assert.deepEqual(matchingCodes(names, '', { all: true }), names);
});

test('codes starting with what is typed come first, then codes containing it', () => {
  assert.deepEqual(matchingCodes(names, 'tea'), ['teamwork', 'Team roles']);
  assert.deepEqual(matchingCodes(names, 'group'), ['mixed-discipline group']);
  assert.deepEqual(matchingCodes(names, 'ro'), ['mixed-discipline group', 'Team roles']);
  assert.deepEqual(matchingCodes(names, 'l'), ['language of other fields', 'mixed-discipline group', 'Team roles']);
});

test('a code typed in full shows no list', () => {
  assert.deepEqual(matchingCodes(names, 'Teamwork'), []);
});

const files = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? files(p) : p.endsWith('.js') ? [p] : [];
});
const ui = files(new URL('../src/ui', import.meta.url).pathname);

test('no screen uses the browser’s datalist for codes', () => {
  for (const file of ui) assert.doesNotMatch(readFileSync(file, 'utf8'), /<datalist|\slist="/, file);
});

test('text fields avoid "name" in their id and label, so browsers do not offer a person’s name', () => {
  for (const file of ui) {
    const text = readFileSync(file, 'utf8');
    for (const input of text.match(/<input\b[^>]*>/g) ?? []) {
      if (/type="(checkbox|radio|file|range|number|color|hidden)"/.test(input)) continue;
      if (/id="coderName"/.test(input)) continue; // asks for the coder's own name or initials
      assert.doesNotMatch(input, /\sid="[^"]*(?<!re)name[^"]*"/i, `${file}: ${input}`);
      assert.doesNotMatch(input, /aria-label="[^"]*\bname"/i, `${file}: ${input}`);
      assert.match(input, /autocomplete="off"/, `${file}: ${input}`);
    }
  }
});

// Design round 65: the code you already have is offered before a second
// spelling of it is made; it only shows, Enter still makes what was typed.
test('codes a typing slip or two away are offered, case, spaces and hyphens ignored', () => {
  const codes = ['samarbeid', 'co-operation', 'kunnskap', 'own growth', 'time'];
  assert.deepEqual(closeCodes(codes, 'samarbied'), ['samarbeid']);
  assert.deepEqual(closeCodes(codes, 'cooperation'), ['co-operation']);
  assert.deepEqual(closeCodes(codes, 'kunskap'), ['kunnskap']);
  assert.deepEqual(closeCodes(codes, 'owngrowth'), ['own growth']);
});

test('short words, exact names and names already listed are not offered as close', () => {
  const codes = ['samarbeid', 'time', 'tide'];
  assert.deepEqual(closeCodes(codes, 'tim'), [], 'under four letters: too many false friends');
  assert.deepEqual(closeCodes(codes, 'Samarbeid'), [], 'the same code in other case');
  assert.deepEqual(closeCodes(codes, 'samarbeit', ['samarbeid']), [], 'already in the list');
});
