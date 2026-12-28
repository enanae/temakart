// 28 Dec 2026: "Replace with a placeholder" did nothing for six days while
// reading, because its method had been taken out of the project (PR 488) and
// the screen still called it. A name that is not hidden when a person has
// asked for it is the worst fault this app can have, so every call to the
// project from a screen must have a method behind it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Project } from '../src/core/project.js';
import { projectTexts } from '../src/core/deidentify.js';

const SRC = path.resolve(import.meta.dirname, '../src');
const filesIn = (dir) => fs.readdirSync(dir, { withFileTypes: true })
  .flatMap((entry) => (entry.isDirectory() ? filesIn(path.join(dir, entry.name)) : entry.name.endsWith('.js') ? [path.join(dir, entry.name)] : []));

test('every method a file calls on the project is there', () => {
  const project = new Project();
  const missing = filesIn(SRC).flatMap((file) => [...fs.readFileSync(file, 'utf8').matchAll(/\bproject\.([a-zA-Z]\w*)\??\.?[(`]/g)]
    .map(([, name]) => name).filter((name) => !(name in project)).map((name) => `${path.relative(SRC, file)}: ${name}`));
  assert.deepEqual([...new Set(missing)], []);
});

const answers = [
  { id: 'a', personId: 's1', text: 'Kari sa det, og Kari Berg hjalp.' },
  { id: 'b', personId: 's2', text: 'Vi møtte kari berg på Tøyen.' },
];

test('words selected while reading are replaced in every answer at once', () => {
  const project = new Project();
  const texts = projectTexts(project, answers);
  const row = project.hideDetail('  Kari \n Berg ', texts);
  assert.equal(row.uses, 2);
  for (const { text, personId, id } of answers) assert.doesNotMatch(project.deid.shown(text, personId, id), /kari berg/i);
});

test('a word marked not identifying can still be replaced while reading', () => {
  const project = new Project();
  project.deid.notIdentifying = { tøyen: true };
  project.hideDetail('Tøyen', projectTexts(project, answers));
  assert.ok(project.deid.isReplaced('tøyen'));
  assert.equal(project.deid.notIdentifying['tøyen'], undefined);
});
