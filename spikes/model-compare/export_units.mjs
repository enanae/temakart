// Step 1 of the bench data: splits the synthetic test file into units with
// the same code the embedding spike (and the app) uses.
// Usage: node export_units.mjs > /tmp/units.json
import { readFileSync } from 'node:fs';
import { readAnswers } from '../embedding/src/dataset.js';
import { buildUnits } from '../embedding/src/units.js';

const KINDS = ['paragraph', 'answer', 'sentence'];
const file = new URL('../../test-data/studentintervjuer_tverrfaglighet.xlsx', import.meta.url);
const answers = readAnswers(readFileSync(file));
const out = {};
for (const kind of KINDS) {
  out[kind] = buildUnits(answers, kind).map(({ id, interviewId, text }) => ({ id, interviewId, text }));
}
process.stdout.write(JSON.stringify(out));
