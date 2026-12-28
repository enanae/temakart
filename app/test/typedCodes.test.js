// 28 Dec 2026: what the person types is never lost without a sign. After every
// move the cursor is where the next work starts; a code typed and not applied
// is asked about; a memo not saved yet is saved; Undo names whose answer the
// last code was on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, madeUp, key, press, settle, twoCategories } from './lib/screen.js';

const LONG = 'Det var nyttig å høre andre fag. Vi lærte mye om metode. Men møtene tok lang tid. Gruppen fant til slutt en god form.';
const interviews = () => madeUp().map((a) => ({ ...a, text: `${a.text} ${LONG} ${`${LONG} `.repeat(6)}` }));
const open = (more = {}) => codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers: interviews(), step: 'Coding', ...more });
const list = () => codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers: madeUp(), step: 'Coding' });

const cursor = () => document.activeElement?.dataset?.focus ?? null;
function type(field, text) {
  field.focus();
  field.value = text;
  field.dispatchEvent(new window.Event('input', { bubbles: true }));
}
const codesOf = ({ ws, project }, i = ws.current) => [...project.codes.codesOf(ws.answers[i].id)];
const undoWords = ({ ws }) => ws.changeName({ ...ws.undoStack.at(-1) });

for (const [name, screen] of [['one answer at a time', open], ['the list of short answers', list]]) {
  test(`${name}: J, K and a press on Next answer all leave the cursor in the code field`, async () => {
    const { $, ws } = await screen();
    const first = ws.current;
    $('.quote').focus();
    key('j');
    assert.notEqual(ws.current, first);
    assert.equal(cursor(), 'codeField', 'after J');
    key('Escape');
    key('k');
    assert.equal(ws.current, first);
    assert.equal(cursor(), 'codeField', 'after K');
    press($('#nextInOrder'));
    assert.equal(cursor(), 'codeField', 'after a press');
  });

  test(`${name}: Shift+Enter in an empty field opens the next answer, one for a held key`, async () => {
    const { $, ws } = await screen();
    const first = ws.current;
    $('#codeField').focus();
    key('Enter', undefined, { shiftKey: true });
    const second = ws.current;
    assert.notEqual(second, first);
    assert.equal(cursor(), 'codeField');
    assert.equal($('#codeError').textContent, '');
    key('Enter', undefined, { shiftKey: true, repeat: true });
    assert.equal(ws.current, second);
  });
}

test('a J that is held down does not write in the field it leads to', async () => {
  const { $ } = await open();
  $('.quote').focus();
  key('j');
  assert.ok(key('j', undefined, { repeat: true }).defaultPrevented);
  assert.ok(!key('j').defaultPrevented, 'a new press writes a j');
});

test('the new answer is read aloud, since the cursor is in the field', async () => {
  const { $, ws } = await open();
  key('j', $('.quote'));
  assert.match($('#announce').textContent, /^Answer from student \d+/);
  assert.ok($('#announce').textContent.includes(ws.answers[ws.current].text.slice(0, 40)));
});

test('a code typed and not applied is asked about before the answer is left', async () => {
  const s = await open();
  const { $, ws } = s;
  const first = ws.current;
  type($('#codeField'), 'lære mer');
  press($('#nextInOrder'));
  assert.equal(ws.current, first, 'the answer stays open');
  assert.match($('#codeError').textContent, /“lære mer” is not applied yet\./);
  assert.equal(cursor(), 'applyTyped');
  key('w');
  assert.equal($('textarea[data-focus="memoText"]'), null, 'no letter is a key while it is asked');
  press($('#applyTyped'));
  assert.deepEqual(codesOf(s, first), ['lære mer']);
  assert.notEqual(ws.current, first, 'and then it goes on');
  assert.equal($('#codeField').value, '');
  assert.equal(cursor(), 'codeField');
});

test('the person can go on without the code, or go back to the word', async () => {
  const s = await open();
  const { $, ws } = s;
  const first = ws.current;
  type($('#codeField'), 'lære mer');
  press($('#nextInOrder'));
  key('Escape');
  assert.equal(ws.current, first);
  assert.equal($('#codeField').value, 'lære mer');
  assert.equal(cursor(), 'codeField');
  assert.equal($('#codeError').textContent, '');
  press($('#nextInOrder'));
  press($('#leaveTyped'));
  assert.notEqual(ws.current, first);
  assert.deepEqual(codesOf(s, first), []);
  press($('#back'));
  assert.equal(ws.current, first);
  assert.equal($('#codeField').value, '');
});

test('Back does not ask, Next answer returns to the answer that was left, and the typed words are there', async () => {
  const s = await open();
  const { $, ws } = s;
  const first = ws.current;
  press($('#nextInOrder'));
  const second = ws.current;
  type($('#codeField'), 'lære m');
  press($('#back'));
  assert.equal(ws.current, first);
  assert.equal($('#codeField').value, '');
  press($('#nextInOrder'));
  assert.equal(ws.current, second);
  assert.equal($('#codeField').value, 'lære m');
  press($('#nextInOrder'));
  assert.equal(ws.current, second, 'going on asks');
  press($('#leaveTyped'));
  assert.notEqual(ws.current, first);
  assert.notEqual(ws.current, second, 'and then opens a new answer');
});

test('after Undo the cursor is in the code field, not on Undo, and Ctrl+Z works there while nothing is typed', async () => {
  const s = await open();
  const { $, ws } = s;
  const code = (text) => { type($('#codeField'), text); $('#newCode').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })); };
  code('tid');
  await settle();
  code('samarbeid');
  await settle();
  ws.undo();
  assert.equal(cursor(), 'codeField');
  assert.deepEqual(codesOf(s), ['tid']);
  type($('#codeField'), 'x');
  key('z', undefined, { ctrlKey: true });
  assert.deepEqual(codesOf(s), ['tid'], 'the field has its own undo');
  type($('#codeField'), '');
  ws.render();
  $('#codeField').focus();
  key('z', undefined, { ctrlKey: true });
  assert.deepEqual(codesOf(s), []);
});

test('Esc in a memo keeps what is written', async () => {
  const { $, ws, project } = await open();
  press($('[data-memo-open]'));
  type($('textarea[data-focus="memoText"]'), 'Hva mener de?');
  key('Escape');
  assert.equal(project.memos.about('answer', ws.answers[ws.current].id).length, 1);
  assert.equal($('textarea[data-focus="memoText"]'), null);
});

test('leaving the step or opening the overview asks too', async () => {
  const s = await open();
  const { $, ws, steps } = s;
  const first = ws.current;
  type($('#codeField'), 'lære mer');
  ws.routeNav.open(steps.findIndex((step) => step.tool === 'categories'), ws);
  assert.equal(ws.tab, 'code');
  key('Escape');
  ws.showOverview();
  assert.equal(ws.tab, 'code');
  press($('#applyTyped'));
  assert.equal(ws.tab, 'home');
  assert.deepEqual(codesOf(s, first), ['lære mer']);
});

test('typed words and the question stay when the screen is drawn again', async () => {
  const { $, ws } = await open();
  type($('#codeField'), 'lære mer');
  ws.render();
  assert.equal($('#codeField').value, 'lære mer');
  press($('#nextInOrder'));
  ws.renderKeepingTyped();
  assert.ok($('#applyTyped'));
  assert.equal(cursor(), 'applyTyped');
});

test('a code the answer has already is not asked about', async () => {
  const s = await open();
  const { $, ws } = s;
  const first = ws.current;
  type($('#codeField'), 'tid');
  key('Enter', undefined, { shiftKey: true });
  press($('#back'));
  assert.equal(ws.current, first);
  type($('#codeField'), 'tid');
  press($('#nextInOrder'));
  assert.notEqual(ws.current, first);
});

test('a J written in the field is said to be a key, and a second Enter applies it', async () => {
  const s = await open();
  const { $, $$, ws } = s;
  const first = ws.current;
  const submit = () => $('#newCode').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  type($('#codeField'), 'j');
  submit();
  assert.deepEqual(codesOf(s), []);
  assert.match($('#codeError').textContent, /Press Enter again to apply “j” as a code\. Or press Esc and then J for the next answer\./);
  submit();
  assert.deepEqual(codesOf(s), ['j']);
  assert.equal($$('#applyTyped').length, 0);
  press($('#nextInOrder'));
  const second = ws.current;
  type($('#codeField'), 'kk');
  press($('#nextInOrder'));
  assert.notEqual(ws.current, second, 'no question about a try at moving');
  assert.notEqual(ws.current, first);
});

test('Undo after Shift+Enter names the code just applied and whose answer it was on, and takes it back', async () => {
  const s = await open();
  const { $, ws } = s;
  const first = ws.current;
  type($('#codeField'), 'tid');
  $('#newCode').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await settle();
  assert.equal(undoWords(s), 'Coded “tid”');
  type($('#codeField'), 'samarbeid');
  key('Enter', undefined, { shiftKey: true });
  await settle();
  assert.notEqual(ws.current, first);
  assert.equal(undoWords(s), `Coded “samarbeid” (${ws.studentName(first)})`);
  ws.undo();
  assert.deepEqual(codesOf(s, first), ['tid']);
  assert.equal(undoWords(s), `Coded “tid” (${ws.studentName(first)})`);
});

test('a memo on the answer is saved when the next answer is opened, and can be undone', async () => {
  const { $, ws, project } = await open();
  const { id } = ws.answers[ws.current];
  press($('[data-memo-open]'));
  type($('textarea[data-focus="memoText"]'), 'Hva mener de med fag?');
  press($('#nextInOrder'));
  await settle();
  assert.deepEqual(project.memos.about('answer', id).map((memo) => memo.text), ['Hva mener de med fag?']);
  assert.match($('#announce').textContent, /^Memo saved\. Answer from/);
  assert.equal(ws.undoStack.at(-1).label, 'Memo saved');
  ws.undo();
  assert.equal(ws.project.memos.about('answer', id).length, 0);
});

test('a memo beside what is read in Familiarisation is saved when the next one is opened', async () => {
  const { $, project } = await codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers: interviews(), step: 'Familiarisation' });
  const { current } = project.familiarisation;
  type($('#interviewMemo'), 'Rolig tone');
  press($('#famNext'));
  assert.deepEqual(project.memos.about('interview', current).map((memo) => memo.text), ['Rolig tone']);
  assert.equal($('#interviewMemo').value, '');
});

test('J opens the next code where the codes are read against their answers', async () => {
  const { $, ws } = await open({ setUp: twoCategories });
  ws.compareByCode();
  ws.chooseBookCode('tid', 'underTitle'); // the first of the two in the list
  key('j', document.body);
  assert.equal(ws.bookCode, 'samarbeid');
  key('j');
  assert.equal(ws.bookCode, 'samarbeid', 'the last code of the list');
  assert.ok($('#nextCode').disabled);
});

test('Graneheim and Lundman: the cursor is where the part is written about, also before it is chosen', async () => {
  const { $, ws } = await codingScreen({ method: { id: 'qca', kind: 'graneheim' }, answers: interviews(), step: 'readCode' });
  ws.showTab('code');
  press($('#nextInOrder'));
  assert.equal(cursor(), 'condensed-whole');
  key('j', document.body);
  assert.equal(cursor(), 'condensed-whole');
});

test('no code fits: C goes to the code field, and a typed code is there again when the answer comes back', async () => {
  const { $ } = await codingScreen({ method: { id: 'dca', kind: 'mayringDeductive' }, answers: madeUp(3), step: 'noCodeFits', setUp: (p) => { for (const id of ['a0', 'a1']) { p.openForCoding(id); p.judgedAnswers.add(id); } } });
  const first = $('.recodeCard').dataset.answer;
  key('c', document.body);
  assert.equal(cursor(), 'noCodeField');
  type($('#noCodeField'), 'ny kode');
  press($('#noCodeLater'));
  assert.notEqual($('.recodeCard').dataset.answer, first);
  press($('#noCodeLater'));
  assert.equal($('.recodeCard').dataset.answer, first);
  assert.equal($('#noCodeField').value, 'ny kode');
});
