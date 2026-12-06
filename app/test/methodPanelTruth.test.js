// Today's audit, N1: the Method panel said "switched-on tools are in your
// route", but some switched-on tools live inside another step. Each
// switched-on tool now says where it is, and that place must exist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { routeOf, toolSwitches } from '../src/core/route.js';
import { METHODS, OWN } from '../src/core/methods.js';

test('every switched-on tool in every method says where it is, and that step exists', () => {
  for (const method of [...METHODS, OWN]) {
    for (const kind of method.kinds) {
      const project = new Project();
      project.chooseMethod({ id: method.id, kind: kind.id, called: 'categories', help: 'after', label: method.id });
      const labels = routeOf(project).map((s) => s.label);
      for (const tool of toolSwitches(project).filter((t) => t.on)) {
        assert.ok(tool.where, `${method.id}/${kind.id}: ${tool.id} is on but has no place`);
        const named = tool.where.replace(/^Step \d+, /, '').replace(/^Inside /, '');
        if (/^Step/.test(tool.where)) assert.ok(labels.includes(named), `${method.id}/${kind.id}: ${tool.where}`);
      }
    }
  }
});
