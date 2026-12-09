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
