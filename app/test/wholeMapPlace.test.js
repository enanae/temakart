// Epic G2: the whole map is a List or Map switch inside the reading steps,
// never a step of its own; on in qualitative content analysis, grounded
// theory and phenomenography, one switch away in the others.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { routeOf, toolOn, toolSwitches } from '../src/core/route.js';

const withMethod = (id, kind) => {
  const project = new Project();
  project.chooseMethod({ id, kind, called: 'categories', help: 'after', label: id });
  return project;
};

test('the whole map is never a step', () => {
  for (const [id, kind] of [['qca', 'eloKyngas'], ['gt', 'constructivist'], ['own', 'own']]) {
    assert.ok(!routeOf(withMethod(id, kind)).some((s) => s.tool === 'wholeMap'), id);
  }
});

test('the map is on where the walk put it, one switch away elsewhere', () => {
  assert.equal(toolOn(withMethod('qca', 'eloKyngas'), 'wholeMap'), true);
  assert.equal(toolOn(withMethod('gt', 'constructivist'), 'wholeMap'), true);
  assert.equal(toolOn(withMethod('ta', 'reflexive'), 'wholeMap'), false);
  // Guidelines assessment (Ane, 8 Dec): on where the method looks for variation, and still a switch.
  assert.equal(toolOn(withMethod('phen', 'marton'), 'wholeMap'), true);
  assert.equal(toolOn(withMethod('phen', 'akerlind'), 'wholeMap'), true);
  assert.ok(toolSwitches(withMethod('phen', 'marton')).some((s) => s.id === 'wholeMap'), 'phenomenography can switch it off');
});

// Shape check 2 (9 Dec, backlog 11.1): every method that reads answers has
// the map while reading, or says why not; it is always still a switch.
test('the map is on while reading, or the method says why not', () => {
  assert.equal(toolOn(withMethod('abd', 'timmermans'), 'wholeMap'), true);
  for (const [id, kind] of [['ta', 'reflexive'], ['quant', 'krippendorff'], ['quant', 'emergent']]) {
    const project = withMethod(id, kind);
    assert.equal(toolOn(project, 'wholeMap'), false, id);
    assert.ok(toolSwitches(project).some((s) => s.id === 'wholeMap' && s.reason), `${id}/${kind}: a switch, with its reason`);
  }
});
