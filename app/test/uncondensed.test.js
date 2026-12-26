import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { condensedOf, uncondensedIds, wholeUnit } from '../src/core/meaningUnits.js';

test('the answers with a meaning unit left as written are the ones to come back to', () => {
  const project = new Project();
  const answers = [{ id: 'a', text: 'We learn from others.' }, { id: 'b', text: 'It took much time.' }, { id: 'c', text: 'Only read, not coded.' }];
  project.codes.add('a', 'learning');
  project.codes.add('b', 'time');
  const ids = () => uncondensedIds({ answers, codes: project.codes, judgements: project.judgements });
  assert.deepEqual(ids(), ['a', 'b']);
  project.condenseUnit(wholeUnit('a'), 'learns with others');
  assert.equal(condensedOf(project.judgements, wholeUnit('a')), 'learns with others');
  assert.deepEqual(ids(), ['b']);
});
