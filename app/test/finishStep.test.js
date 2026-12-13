// Design round 72 (Lane D, finishing something): when a press fills the
// current step's count during this visit, the step's ring and Next are marked
// once and the press's own line says it was the last. Arriving on a step
// that was already full says nothing. Checked on a two-answer file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, madeUp, settle, animations } from './lib/screen.js';

async function apply(screen, code) {
  const field = screen.$('#codeField');
  field.value = code;
  field.closest('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await settle(40);
}
const twoAnswers = (setUp) => codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers: madeUp(2), step: 'Coding', setUp });

test('the press that codes the last answer says so, and marks the ring and Next', async () => {
  const screen = await twoAnswers();
  await apply(screen, 'tid');
  assert.equal(screen.$('#announce').textContent, 'Coded “tid”.', 'not the last yet');
  screen.$('#nextInOrder').click();
  await settle(40);
  animations.length = 0;
  await apply(screen, 'samarbeid');
  assert.equal(screen.$('#announce').textContent, 'Coded “samarbeid”. That was the last of this step. Next step: Generating initial themes.');
  const marked = animations.map((a) => a.element);
  assert.ok(marked.includes(screen.$('.routeStep[aria-current] .railRing')), 'the step ring');
  assert.ok(marked.includes(screen.$('#nextStep')), 'Next');
});

test('arriving on a step that is already full says nothing, and a further code is not a finish', async () => {
  const screen = await twoAnswers((p) => { p.codes.add('a0', 'tid'); p.codes.add('a1', 'tid'); });
  animations.length = 0;
  await apply(screen, 'samarbeid');
  assert.doesNotMatch(screen.$('#announce').textContent, /last of this step/);
  assert.ok(!animations.some((a) => a.element === screen.$('#nextStep')));
});
