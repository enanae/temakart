// Round 21 (14 Dec 2026): Ane chose "Warn once, never block". The first
// press of Next far from the step's rule says how far and what the method
// says about going on (week 4), with a button that goes on;
// a second press goes on. And a list asked for from a code says so, with
// the way back to coding.
import test from 'node:test';
import assert from 'node:assert/strict';
import { warnWords, methodSays } from '../src/ui/nextWarn.js';
import { codingScreen, madeUp, press, settle } from './lib/screen.js';

test('the words: under half the step’s count, with the method’s rule', () => {
  const count = { done: 3, of: 1195, unit: 'answer', end: 'all coded' };
  assert.equal(warnWords(count, 'Braun and Clarke 2021: code across the whole dataset; some answers may get no code'), '3 of 1,195 answers coded so far. Braun and Clarke 2021: code across the whole dataset; some answers may get no code.');
  assert.equal(warnWords({ ...count, done: 600 }, 'x'), '', 'half way is near enough');
  assert.equal(warnWords(null, 'x'), '', 'a step with no count is not asked about');
  assert.match(warnWords({ done: 1, of: 20, unit: 'student', end: 'all read once' }, ''), /^1 of 20 students read so far\.$/);
});

test('Next far from the rule asks once, and never blocks', async () => {
  const { $, ws } = await codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers: madeUp(), step: 'Coding' });
  const at = ws.routeNav.current;
  press($('#nextStep'));
  await settle();
  assert.equal(ws.routeNav.current, at, 'the first press stays');
  assert.match($('#nextWarn').textContent, /No answers coded yet\. Braun and Clarke 2021: code across the whole dataset; some answers may get no code\./);
  assert.equal(globalThis.document.activeElement?.id, 'nextWarnStay', 'staying is the default');
  press($('#nextWarnStay'));
  assert.equal($('#nextWarn'), null);
  press($('#nextStep'));
  await settle();
  assert.equal(ws.routeNav.current, at + 1, 'asked once: the second press goes on');
});

test('the go-on button goes on', async () => {
  const { $, ws } = await codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers: madeUp(), step: 'Coding' });
  const at = ws.routeNav.current;
  press($('#nextStep'));
  press($('#nextWarnGo'));
  await settle();
  assert.equal(ws.routeNav.current, at + 1);
});

test('a step whose count is past half goes on at the first press', async () => {
  const { $, ws } = await codingScreen({
    method: { id: 'ta', kind: 'reflexive' }, answers: madeUp(), step: 'Coding',
    setUp: (p) => ['a0', 'a1', 'a2', 'a3', 'a4'].forEach((id) => p.codes.add(id, 'samarbeid')),
  });
  const at = ws.routeNav.current;
  press($('#nextStep'));
  await settle();
  assert.equal($('#nextWarn'), null);
  assert.equal(ws.routeNav.current, at + 1);
});

test('a jump forward in the step list asks as Next does; going back never asks', async () => {
  const { $, $$, ws } = await codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers: madeUp(), step: 'Coding' });
  const at = ws.routeNav.current;
  const row = (i) => $$('.routeStep').find((b) => Number(b.dataset.step) === i);
  press(row(at + 2));
  await settle();
  assert.equal(ws.routeNav.current, at, 'the first jump stays');
  assert.ok($('#nextWarn'));
  press($('#nextWarnGo'));
  await settle();
  assert.equal(ws.routeNav.current, at + 2, 'going on goes to the pressed step');
  press(row(at - 1));
  await settle();
  assert.equal(ws.routeNav.current, at - 1, 'back is never asked');
});

test('leaving an empty codebook says so', async () => {
  const { $ } = await codingScreen({ method: { id: 'quant', kind: 'krippendorff' }, answers: madeUp(), step: 'Codebook with definitions' });
  press($('#nextStep'));
  await settle();
  assert.match($('#nextWarn')?.textContent ?? '', /^No codes in the codebook yet\./);
});

test('Mayring’s first step asks for the selection criterion, not codes', async () => {
  const { $ } = await codingScreen({ method: { id: 'qca', kind: 'mayringInductive' }, answers: madeUp(), step: 'Category definition and level of abstraction' });
  press($('#nextStep'));
  await settle();
  assert.match($('#nextWarn')?.textContent ?? '', /^No selection criterion written yet\./);
});

test('the warning says what the method says about going on (week 4)', async () => {
  const { $ } = await codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers: madeUp(), step: 'Coding' });
  press($('#nextStep'));
  await settle();
  assert.match($('#nextWarn').textContent, /Steps can be revisited/);
  assert.equal($('#nextWarnGo').textContent, 'Go on, come back later');
});

test('each method’s answer names its source, and the cost where the source names one', () => {
  assert.match(methodSays({ id: 'ta', kind: 'reflexive' }, 'read').says, /^Braun and Clarke 2021: the phases are recursive/);
  assert.match(methodSays({ id: 'fw', kind: 'gale' }, 'read').says, /^Gale et al. 2013/);
  assert.match(methodSays({ id: 'qca', kind: 'graneheim' }, 'read').says, /^Graneheim, Lindgren and Lundman 2017/);
  assert.match(methodSays({ id: 'gt', kind: 'constructivist' }, 'code').says, /^Charmaz 2014/);
  assert.deepEqual(methodSays({ id: 'quant', kind: 'krippendorff' }, 'hypotheses').go, 'Go on without them');
  assert.match(methodSays({ id: 'quant', kind: 'krippendorff' }, 'hypotheses').says, /only be explored, not tested/);
  assert.equal(methodSays({ id: 'qca', kind: 'mayringInductive' }, 'criterion').go, 'Go on without it');
  assert.equal(methodSays({ id: 'qca', kind: 'eloKyngas' }, 'other').says, 'Steps can be revisited: you can come back to this step.');
});
