// Plan 2 B3: a student with no second coder chooses "On my own", and the
// choice is kept with the project.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CoderWork } from '../src/core/coders.js';

test('coding on my own is kept with the project', () => {
  const work = new CoderWork({ alone: true });
  assert.equal(CoderWork.fromJSON(JSON.parse(JSON.stringify(work))).alone, true);
  assert.equal(new CoderWork().alone, false, 'with a second coder by default');
});
