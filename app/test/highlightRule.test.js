// Design guidelines direction II (8 Dec): a theme or category is shown in
// its highlighter, never as a colour square beside its name.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { hlName, codeTint } from '../src/ui/highlight.js';
import { rulerHtml } from '../src/ui/ruler.js';

const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));

test('no category or theme is drawn as a colour square', () => {
  const offenders = files(new URL('../src/ui', import.meta.url).pathname)
    .filter((f) => f.endsWith('.js') && !f.endsWith('growTab.js'))
    .filter((f) => /class="swatch"/.test(fs.readFileSync(f, 'utf8')));
  assert.deepEqual(offenders, []);
});

test('a name is marked in its own highlighter, escaped', () => {
  assert.equal(hlName({ colour: '--hl2', name: 'A & B' }), '<mark class="hl" style="--hl:var(--hl2)">A &amp; B</mark>');
});

test('a code takes the colour of the category holding it, or none', () => {
  const book = { categoryOf: (c) => (c === 'x' ? { colour: '--hl3' } : null) };
  assert.match(codeTint(book, 'x'), /--hl:var\(--hl3\)/);
  assert.equal(codeTint(book, 'y'), '');
});

test('the ruler is a share of the list maximum, clamped', () => {
  assert.match(rulerHtml(5, 10), /width:50\.0%/);
  assert.match(rulerHtml(12, 10), /width:100\.0%/);
  assert.match(rulerHtml(3, 0), /width:0\.0%/);
});
