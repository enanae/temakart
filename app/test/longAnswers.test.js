// Long answers on the coding screen and in the lists where answers are
// judged (28 Dec 2026): what is cut says so on a button that shows the rest.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { wireAnswerBox, scrollAnswerBox, moreLinesHtml } from '../src/ui/coding/readCode/answerBox.js';
import { haveBoth } from '../src/ui/coding/codeAnswers.js';

const LINE = 27;
const WINDOW = 650;
const TOP = 149;
const DOCK = 260; // px from the box to the codes under it
const CODES = 74;

function classes() {
  const on = new Set();
  return { add: (c) => on.add(c), remove: (c) => on.delete(c), contains: (c) => on.has(c), toggle: (c, is) => (is ? on.add(c) : on.delete(c)) };
}
const element = (own) => Object.assign(own, { style: {}, classList: classes(), listeners: {}, addEventListener(type, fn) { own.listeners[type] = fn; } });

// The answer box, its text of so many lines, the button and the codes' slot.
function screen(lines) {
  const height = lines * LINE;
  const box = element({
    scrollTop: 0,
    get clientHeight() { return parseFloat(this.style.height); },
    get scrollHeight() { return Math.max(height, this.clientHeight); },
    getBoundingClientRect() { return { top: TOP, bottom: TOP + this.clientHeight }; },
    querySelector: () => quote,
    scrollTo({ top }) { this.scrollTop = Math.max(0, Math.min(top, this.scrollHeight - this.clientHeight)); this.listeners.scroll(); },
  });
  const quote = { getBoundingClientRect: () => ({ bottom: TOP + height - box.scrollTop }), lineHeight: `${LINE}px` };
  const more = element({ hidden: true, innerHTML: '' });
  const codes = { getBoundingClientRect: () => ({ top: TOP + (box.clientHeight || 0) + DOCK }), minHeight: `${CODES}px` };
  box.style.height = '0px';
  const parts = { '.answerRead': box, '.moreLines': more, '.answer .codesSlot': codes };
  return { box, more, body: { querySelector: (selector) => parts[selector] ?? null } };
}
const label = (button) => button.innerHTML.replace(/<kbd.*/, '').trim();

beforeEach(() => {
  globalThis.matchMedia = (query) => ({ matches: !query.includes('reduced-motion') });
  globalThis.window = { scrollY: 0, innerHeight: WINDOW, addEventListener() {}, removeEventListener() {} };
  globalThis.document = { querySelectorAll: () => [] };
  globalThis.getComputedStyle = (part) => part;
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };
});

test('the answer gets the room the window has left over the field and the codes', () => {
  const { box, body } = screen(4);
  wireAnswerBox(body, 'R1');
  assert.ok(TOP + box.clientHeight + DOCK + CODES <= WINDOW, 'the codes end inside the window');
  assert.ok(TOP + box.clientHeight + DOCK + CODES > WINDOW - LINE, 'less than a line stands unused');
});

test('an answer that fits has no button; a cut one says how many lines are left, and a press shows them', () => {
  const short = screen(4);
  wireAnswerBox(short.body, 'R1');
  assert.equal(short.more.hidden, true);
  const long = screen(9);
  wireAnswerBox(long.body, 'R2');
  assert.equal(long.more.hidden, false);
  assert.match(label(long.more), /^Show \d+ more lines$/);
  long.more.onclick();
  assert.ok(long.box.scrollTop > 0);
  assert.equal(label(long.more), 'Back to the top of the answer');
  long.more.onclick();
  assert.equal(long.box.scrollTop, 0);
});

test('Page Down reads on, and a code given at the end of the answer leaves the reader there', () => {
  const first = screen(9);
  wireAnswerBox(first.body, 'R3');
  assert.ok(scrollAnswerBox({ key: 'PageDown', preventDefault() {} }, first.body));
  const place = first.box.scrollTop;
  assert.ok(place > 0);
  const again = screen(9); // the same answer, drawn again
  wireAnswerBox(again.body, 'R3');
  assert.equal(again.box.scrollTop, place);
  const next = screen(9);
  wireAnswerBox(next.body, 'R4');
  assert.equal(next.box.scrollTop, 0, 'another answer starts at its top');
});

test('a reader at the end sees the last line also when the box gets lower', () => {
  let fitAgain = null;
  globalThis.ResizeObserver = class { constructor(fit) { fitAgain = fit; } observe() {} disconnect() {} };
  const { box, more, body } = screen(9);
  wireAnswerBox(body, 'R6');
  more.onclick();
  const place = box.scrollTop;
  globalThis.window.innerHeight = WINDOW - LINE;
  fitAgain();
  assert.ok(box.scrollTop > place);
  assert.equal(label(more), 'Back to the top of the answer');
});

test('a screen drawn again while the page turns ends where the page was going', () => {
  const turning = screen(9);
  wireAnswerBox(turning.body, 'R5');
  let goal = 0;
  turning.box.scrollTo = ({ top }) => { goal = top; }; // smooth: nothing has moved yet
  scrollAnswerBox({ key: 'PageDown', preventDefault() {} }, turning.body);
  assert.ok(goal > 0);
  const again = screen(9);
  wireAnswerBox(again.body, 'R5');
  assert.equal(again.box.scrollTop, goal);
});

test('the button is a real button that the keys can reach', () => {
  assert.match(moreLinesHtml, /^<button type="button"/);
});

test('two codes compared for a merge say how many answers have both', () => {
  const answers = { a: ['R1', 'R2', 'R3'], b: ['R2', 'R3'], c: ['R9'], d: ['R1'] };
  const ws = { answersWithCode: (code) => answers[code], project: { words: (text) => text } };
  assert.equal(haveBoth(ws, 'a', 'b'), '2 answers have both codes.');
  assert.equal(haveBoth(ws, 'a', 'd'), '1 answer has both codes.');
  assert.equal(haveBoth(ws, 'a', 'c'), 'No answer has both codes.');
});
