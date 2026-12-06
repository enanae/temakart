// Design round 11 (6 Dec 2026): screens fit datasets of many short survey
// answers (median 15 words, many of 1 to 4 words), not only interviews.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ownWordsOf, OWN_WORDS_BELOW } from '../src/core/frameworkMatrix.js';

const SRC = new URL('../src/', import.meta.url).pathname;
const read = (rel) => readFileSync(join(SRC, rel), 'utf8');

test('a framework cell counts a short answer as the student’s own words', () => {
  assert.equal(OWN_WORDS_BELOW, 12);
  assert.equal(ownWordsOf([{ text: ' Nye venner. ' }]), 'Nye venner.');
  assert.equal(ownWordsOf([{ text: 'Samarbeid' }, { text: 'tid' }]), 'Samarbeid · tid');
  assert.equal(ownWordsOf([{ text: 'en to tre fire fem seks sju åtte ni ti elleve tolv' }]), null);
  assert.equal(ownWordsOf([{ text: '' }]), null);
});

test('one-sentence answers get no underline and no sentence-keys line', () => {
  const src = read('ui/coding/readCodeTab.js');
  assert.match(src, /const near = hasSentences\(item\.text\) \? closestSentence/);
  assert.match(src, /\$\{sentences \? '<p class="small keyLine" id="partKeys">/);
});

test('screens say “answers”, not “interview”, about one student’s text', () => {
  const files = [];
  const walk = (dir) => readdirSync(dir).forEach((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path); else if (name.endsWith('.js')) files.push(path);
  });
  walk(SRC);
  const said = /Show the whole interview|anyone else.s interview|the interview text|'an interview'/;
  const hits = files.filter((f) => said.test(readFileSync(f, 'utf8')));
  assert.deepEqual(hits, []);
});

test('round 12: similar answers come right after a short cloud of codes, coverage after them', () => {
  const src = read('ui/coding/readCodeTab.js');
  assert.match(src, /\$\{yourCodes\(ws\)\}\s*\$\{similarBox\(ws\)\}\s*\$\{varietyBar\(ws\)\}/);
  assert.match(src, /<ul class="mine">/);
  assert.doesNotMatch(src, /mineRow/);
  assert.doesNotMatch(read('styles.css'), /\.mineRow/);
});
