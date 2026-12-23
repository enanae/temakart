// Backlog 1.9 (round 17 walk cause 2): the same work counted in one unit
// in every place, and a wait estimate that does not jump.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { batchWork } from '../src/embed/batches.js';
import { MODELS } from '../src/embed/modelChoice.js';
import { codingScreen, madeUp } from './lib/screen.js';
import { allCss } from './lib/css.js';

test('a text longer than the model reads costs no more than the part it reads', () => {
  assert.equal(batchWork(['x'.repeat(2000)]), batchWork(['x'.repeat(9000)]));
  assert.ok(batchWork(['x'.repeat(200)]) < batchWork(['x'.repeat(2000)]));
  assert.ok(batchWork(['x'.repeat(9000)], 512) > batchWork(['x'.repeat(9000)], 128), 'NB-SBERT reads longer texts');
});

test('each model\'s longest input is the one its tokenizer cuts at', () => {
  const folder = { full: 'paraphrase-multilingual-MiniLM-L12-v2', latin: 'paraphrase-multilingual-MiniLM-L12-v2', nb: 'nb-sbert-v2-base' };
  for (const model of MODELS) {
    const path = new URL(`../model-files/${folder[model.id]}/tokenizer_config.json`, import.meta.url);
    if (!existsSync(path)) continue; // a checkout without the model files
    assert.equal(model.maxPieces, JSON.parse(readFileSync(path, 'utf8')).model_max_length, model.id);
  }
});

test('the coding step counts in the step list\'s unit, not in answers read', async () => {
  const { $ } = await codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers: madeUp(), step: 'Coding' });
  assert.equal($('#progress').textContent, '1 of 8 answers opened for coding');
  assert.match(allCss(), /\.work:has\(\.stepRule\) #progress\{display:none\}/);
});
