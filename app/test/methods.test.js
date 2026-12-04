import { test } from 'node:test';
import assert from 'node:assert/strict';
import { METHODS, TOOLS, TOOL_STATE, HELPS, presetFor, profileProblems, methodById } from '../src/core/methods.js';

test('the method table has no problems', () => {
  assert.deepEqual(profileProblems(), []);
});

test('the list holds ten methods, each with at least one kind', () => {
  assert.equal(METHODS.length, 10);
  for (const method of METHODS) assert.ok(method.kinds.length > 0, method.id);
});

test('every preset gives every tool a state', () => {
  for (const method of METHODS) {
    for (const kind of method.kinds) {
      const preset = presetFor(method.id, kind.id);
      assert.equal(Object.keys(preset.tools).length, TOOLS.length);
    }
  }
});

test('reflexive thematic analysis switches grouping off and says why', () => {
  const preset = presetFor('ta', 'reflexive');
  assert.equal(preset.tools.growTheme.state, TOOL_STATE.OFF);
  assert.match(preset.tools.growTheme.reason, /Braun and Clarke/);
  assert.equal(preset.tools.readCode.state, TOOL_STATE.ON);
});

test('a kind can change how the computer helps', () => {
  assert.equal(presetFor('ta', 'codebook').help, HELPS.WHILE);
  assert.equal(presetFor('ta', 'reflexive').help, methodById('ta').help);
});

test('an unknown kind falls back to the first kind', () => {
  assert.equal(presetFor('gt', 'nope').kind, methodById('gt').kinds[0].id);
});

test('an unknown method is refused in plain words', () => {
  assert.throws(() => presetFor('nope'), /There is no method “nope”/);
});
