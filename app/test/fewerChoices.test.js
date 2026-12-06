// Design round 10 (6 December 2026, direction B): the app asks only what
// the method does not already answer. Guards: no screen that only waits
// for the model; the method's details fold into one line; the
// preconceptions note has one door per method; the loop note is not shown
// on steps outside every loop; the summative method's note is true.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { METHODS } from '../src/core/methods.js';
import { presetState, hasPreconceptionsStep } from '../src/ui/methodScreen.js';

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');

test('no waiting screen between the method and step 1 (cause K4)', () => {
  assert.equal(fs.existsSync(new URL('../src/ui/readingScreen.js', import.meta.url)), false);
  assert.doesNotMatch(read('../src/main.js'), /renderReadingScreen|startNow/);
});

test('a method’s details start folded, set by the method (cause K1)', () => {
  for (const method of METHODS) {
    for (const kind of method.kinds) assert.equal(presetState(method.id, kind.id).details, false, `${method.id}/${kind.id}`);
  }
  const screen = read('../src/ui/methodScreen.js');
  assert.match(screen, /id="changeDetails"/);
  assert.doesNotMatch(screen, /data-setting=/, 'one Change for all details, not one per setting');
});

test('methods with a preconceptions step write the note there, not also on the method screen', () => {
  const withStep = [];
  for (const method of METHODS) {
    for (const kind of method.kinds) if (hasPreconceptionsStep(presetState(method.id, kind.id))) withStep.push(`${method.id}/${kind.id}`);
  }
  assert.ok(withStep.some((k) => k.startsWith('phen/')), 'phenomenography brackets in its own step');
  assert.ok(withStep.some((k) => k.startsWith('abd/')), 'abductive analysis writes its theories in its own step');
  assert.equal(hasPreconceptionsStep(presetState('qca', null)), false);
});

test('“I’m not sure” is the first choice in the method list', () => {
  const screen = read('../src/ui/methodScreen.js');
  const list = screen.slice(screen.indexOf('function listHtml'));
  assert.ok(list.indexOf("id: 'unsure'") < list.indexOf('FAMILIES.map'));
});

test('the summative method no longer says word tools come later', () => {
  assert.doesNotMatch(read('../src/ui/methodScreen.js'), /Word tools come in a later update/);
});

test('the loop note is left out on De-identify and the report', () => {
  const bar = read('../src/ui/loopBar.js');
  assert.match(bar, /OUTSIDE_LOOPS = \['deidentify', 'report'\]/);
});

test('the columns screen opens on one sentence when the guesses are sure', () => {
  const screen = read('../src/ui/columnsScreen.js');
  assert.match(screen, /let changing = !mapping\.person;/);
  assert.match(screen, /id="changeColumns"/);
});

test('De-identify groups words by the rule that found them, one decision per group (cause K3)', async () => {
  const { groupRows } = await import('../src/ui/deidentifyStep.js');
  const row = (word, reasons) => ({ key: word.toLowerCase(), word, reasons, uses: 1 });
  const groups = groupRows([
    row('Kari', ['name']), row('Alta', ['place']), row('NTNU', ['institution']), row('SOS1001', ['course']),
    row('Teams', ['capital']), row('Per', ['name', 'capital']), row('the only Sámi student', ['own']),
  ]);
  assert.deepEqual(groups.map((g) => [g.id, g.rows.map((r) => r.word)]), [
    ['name', ['Kari', 'Per']], ['place', ['Alta', 'NTNU']], ['course', ['SOS1001']],
    ['own', ['the only Sámi student']], ['capital', ['Teams']],
  ]);
  const step = read('../src/ui/deidentifyStep.js');
  assert.match(step, /data-group-replace=/);
  assert.match(step, /data-group-not=/);
  assert.match(step, /Decide one by one/);
});

test('the coding screen shows no explanation for tools not ready yet (cause K5)', () => {
  const tab = read('../src/ui/coding/readCodeTab.js');
  assert.match(tab, /<p class="srOnly" id="differentWait">/, 'the wait is told to screen readers only; the disabled button keeps its place');
  assert.doesNotMatch(tab, /shown once the similar answers are ready/);
});
