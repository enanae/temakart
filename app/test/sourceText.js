// Source text of an app file, for tests that check how something is
// written. A class kept in several files (plan C5: core/project/ beside
// core/project.js, ui/coding/workspace/ beside codingWorkspace.js) is read
// whole, so a test does not depend on which file holds a method.
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const SRC = new URL('../src/', import.meta.url);
const PARTS = { 'core/project.js': 'core/project/', 'ui/coding/codingWorkspace.js': 'ui/coding/workspace/', 'ui/coding/readCodeTab.js': 'ui/coding/readCode/' };

export function sourceOf(path) {
  const own = readFileSync(new URL(path, SRC), 'utf8');
  const folder = PARTS[path];
  if (!folder || !existsSync(new URL(folder, SRC))) return own;
  const parts = readdirSync(new URL(folder, SRC)).filter((f) => f.endsWith('.js')).sort();
  return [own, ...parts.map((f) => readFileSync(new URL(folder + f, SRC), 'utf8'))].join('\n');
}
