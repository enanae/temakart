// Saved work is filed under a key made from the file and how it was read,
// and codes and history point at answers by id. If any of these change,
// everyone's saved work is orphaned, so they are pinned here. To change
// one on purpose, migrate the old keys when they are loaded.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readSheets } from '../src/file/workbook.js';
import { findCrossTab, crossTabAnswers, DEFAULT_NAMES } from '../src/file/crossTab.js';
import { fileKey, tableSessionKey, columnsSessionKey, saveSession, loadSession } from '../src/core/session.js';
import { ThemeBook } from '../src/core/themes.js';
import { Project } from '../src/core/project.js';

test('a file key is the first 12 bytes of its SHA-256, in hex', async () => {
  assert.equal(await fileKey(new TextEncoder().encode('abc')), 'ba7816bf8f01cfea414140de');
});

test('session keys keep their format', () => {
  assert.equal(tableSessionKey('ba7816bf8f01cfea414140de', 'Raw data'), 'ba7816bf8f01cfea414140de:table:Raw data');
  assert.equal(columnsSessionKey('ba7816bf8f01cfea414140de', { text: 3, person: 1 }), 'ba7816bf8f01cfea414140de:3:1');
});

test('saved work is stored under "temakart:" and the session key', () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  try {
    const project = new Project();
    project.codes.add('B14', 'new view');
    saveSession('abc:table:Raw data', { themes: new ThemeBook(), read: new Set(['B14']), current: 'B14', project });
    assert.deepEqual([...store.keys()], ['temakart:abc:table:Raw data']);
    assert.deepEqual(loadSession('abc:table:Raw data').project.codes.codesOf('B14'), ['new view']);
  } finally {
    delete globalThis.localStorage;
  }
});

test('answer ids are cell names and student ids are group, year and number', () => {
  const buffer = fs.readFileSync(new URL('../../test-data/cross-tab/cross-tab-test.xlsx', import.meta.url));
  const layout = readSheets(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)).map(findCrossTab).find(Boolean);
  const answers = crossTabAnswers(layout, DEFAULT_NAMES);
  assert.deepEqual(answers.slice(0, 2).map(({ answerId, personId, question }) => ({ answerId, personId, question })), [
    { answerId: 'B14', personId: 'HF-1-01', question: 'advantages' },
    { answerId: 'C14', personId: 'HF-1-01', question: 'disadvantages' },
  ]);
  assert.equal(answers.at(-1).answerId, 'G77');
  assert.equal(answers.at(-1).personId, 'MN-3-31');
});
