import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tabTitle } from '../src/ui/tabTitle.js';

test('the start screen shows the app name alone', () => {
  assert.equal(tabTitle(null), 'temakart');
});

test('another screen shows its view first, then the app name', () => {
  assert.equal(tabTitle('Codebook'), 'Codebook · temakart');
});

test('spaces and line breaks from the page are tidied', () => {
  assert.equal(tabTitle('  Check the\n   columns '), 'Check the columns · temakart');
});

test('an empty heading counts as no view', () => {
  assert.equal(tabTitle('   '), 'temakart');
});
