// Backlog 2.5 (9 Dec 2026): the route check, the stillness sweep and the
// door inventory share one made-up returning project at real size
// (scripts/lib/returning.mjs). Guards that it stays real-sized, made up and
// the same on every run, and that the three scripts use it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildReturning } from '../scripts/lib/returning.mjs';

const ids = Array.from({ length: 1195 }, (_, i) => `a${i}`);
const build = () => buildReturning({ ids, method: 'Thematic analysis', now: Date.UTC(2026, 11, 9) });

test('the returning project is real-sized: about 600 coded answers, 91 codes, 8 categories', () => {
  const state = build();
  const coded = Object.keys(state.codes);
  const names = new Set(Object.values(state.codes).flat());
  assert.ok(coded.length >= 600 && coded.length <= 720, `${coded.length} answers coded`);
  assert.equal(names.size, 91);
  assert.equal(state.categories.categories.length, 8);
  assert.ok(state.memos.memos.length >= 3);
  assert.ok(coded.every((id) => ids.includes(id)), 'codes only answers the file has');
});

test('the returning project is the same on every run (pictures can be compared)', () => {
  assert.deepEqual(build(), build());
});

test('route check, stillness sweep and door inventory fill the project the same way', () => {
  for (const script of ['routes.mjs', 'stillness.mjs', 'doors.mjs']) {
    const text = readFileSync(new URL(`../scripts/${script}`, import.meta.url), 'utf8');
    assert.match(text, /from '\.\/lib\/returning\.mjs'/, script);
    assert.doesNotMatch(text, /reentry_state2|import\([^)]*\/mnt\//, `${script} reads nothing outside the repository`);
  }
});
