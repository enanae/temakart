import test from 'node:test';
import assert from 'node:assert/strict';
import { FAMILIES, METHODS, familyOf, approachOf, presetFor, TOOLS } from '../src/core/methods.js';
import { toolSwitches } from '../src/core/route.js';

test('every method is in exactly one family, and there are 7 families', () => {
  assert.equal(FAMILIES.length, 7);
  for (const method of METHODS) assert.equal(FAMILIES.filter((f) => f.approaches.some((a) => a.method === method.id)).length, 1, method.id);
});

test('directed and summative content analysis are approaches of qualitative content analysis; hybrid is a kind of thematic analysis', () => {
  for (const id of ['qca', 'dca', 'sum']) assert.equal(familyOf(id).id, 'qca');
  for (const id of ['ta', 'hyb']) assert.equal(familyOf(id).id, 'ta');
  assert.equal(approachOf('ta', 'codebook').name, 'Codebook (template)');
  assert.equal(approachOf('dca', 'mayringDeductive').name, 'Directed');
});

test('the Method panel offers at most 21 switches for any method kind, and never the report', () => {
  for (const method of METHODS) {
    for (const kind of method.kinds) {
      const preset = presetFor(method.id, kind.id);
      const project = { method: { id: method.id, kind: kind.id, called: preset.called, tools: {}, added: [] }, help: preset.help };
      const switches = toolSwitches(project);
      assert.ok(switches.length <= 21, `${method.id}/${kind.id}: ${switches.length}`);
      assert.ok(!switches.some((s) => s.id === 'report'));
      // a method's own phase tools are still there when its route uses them
      for (const [, tool] of kind.steps) if (TOOLS.find((t) => t.id === tool).phase) assert.ok(switches.some((s) => s.id === tool), `${method.id}/${kind.id} keeps ${tool}`);
    }
  }
});
