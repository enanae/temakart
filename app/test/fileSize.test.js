// Plan C5 (9 Dec 2026): the project and the coding workspace were each one
// file of over 1,600 lines. Their methods now sit in one file per area of
// work (core/project/, ui/coding/workspace/), mixed into the class. Each
// file stays under 600 lines, so a reader finds a method by its area.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const SRC = new URL('../src/', import.meta.url);
const MAX_LINES = 600;
const files = ['core/project.js', 'ui/coding/codingWorkspace.js',
  ...readdirSync(new URL('core/project/', SRC)).map((f) => `core/project/${f}`),
  ...readdirSync(new URL('ui/coding/workspace/', SRC)).map((f) => `ui/coding/workspace/${f}`)];

// Plan 2 (9 Dec): the same limit for every script in app/src, so a file
// is split by responsibility before it grows past what a reader holds.
// The files below are over it today; each lane splits its own on its
// code-health day (plan 2, day 5) and takes it off this list. Empty since
// code health C (13 Dec). Until then
// a file on it may grow by at most GROWTH lines, so work before day 5 is
// not blocked, but nothing drifts far.
const OVER_TODAY = {};

const GROWTH = 50;

function scriptsIn(folder) {
  return readdirSync(new URL(folder, SRC), { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return scriptsIn(`${folder}${entry.name}/`);
    return entry.name.endsWith('.js') ? [`${folder}${entry.name}`] : [];
  });
}

test('every script in app/src stays under 600 lines, or grows little while it waits to be split', () => {
  for (const file of scriptsIn('')) {
    const lines = readFileSync(new URL(file, SRC), 'utf8').split('\n').length;
    const most = OVER_TODAY[file];
    if (most) assert.ok(lines <= most + GROWTH, `${file} has ${lines} lines (${most} on 9 Dec); split it rather than grow it`);
    else assert.ok(lines < MAX_LINES, `${file} has ${lines} lines; split it by responsibility`);
  }
  for (const file of Object.keys(OVER_TODAY)) {
    const lines = readFileSync(new URL(file, SRC), 'utf8').split('\n').length;
    assert.ok(lines >= MAX_LINES, `${file} is under ${MAX_LINES} lines now; take it off OVER_TODAY`);
  }
});

test('the project and the coding workspace stay in files under 600 lines', () => {
  for (const file of files) {
    const lines = readFileSync(new URL(file, SRC), 'utf8').split('\n').length;
    assert.ok(lines < MAX_LINES, `${file} has ${lines} lines; move a group of methods to a file of its own`);
  }
});

test('every method file is mixed into its class', async () => {
  const { Project } = await import('../src/core/project.js');
  const { CodingWorkspace } = await import('../src/ui/coding/codingWorkspace.js');
  for (const [cls, folder] of [[Project, 'core/project/'], [CodingWorkspace, 'ui/coding/workspace/']]) {
    for (const file of readdirSync(new URL(folder, SRC)).filter((f) => f !== 'shared.js')) {
      const part = Object.values(await import(new URL(folder + file, SRC).href)).find((v) => typeof v === 'function');
      for (const name of Object.getOwnPropertyNames(part.prototype).filter((n) => n !== 'constructor')) {
        assert.ok(Object.getOwnPropertyDescriptor(cls.prototype, name), `${cls.name}.${name} from ${folder}${file}`);
      }
    }
  }
});

// Code health C (13 Dec): the style sheet was one file of 2,550 lines. It is
// now styles.css importing one file per area (src/styles/), in the order the
// rules always had, and every style file stays under the same limit.
function sheetsIn(folder) {
  return readdirSync(new URL(folder, SRC), { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return sheetsIn(`${folder}${entry.name}/`);
    return entry.name.endsWith('.css') ? [`${folder}${entry.name}`] : [];
  });
}

test('every style sheet in app/src stays under 600 lines', () => {
  for (const file of sheetsIn('')) {
    const lines = readFileSync(new URL(file, SRC), 'utf8').split('\n').length;
    assert.ok(lines < MAX_LINES, `${file} has ${lines} lines; split it by area`);
  }
});
