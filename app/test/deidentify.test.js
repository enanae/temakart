import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wordsIn, findWords, reasonsFor, kindFor, phraseIn, wordsToCheckIn, Deidentification } from '../src/core/deidentify.js';

test('a first name is found with a capital letter, not as an ordinary word', () => {
  assert.deepEqual(reasonsFor('Per', false), ['name']);
  assert.deepEqual(reasonsFor('per', false), []);
});

test('a capital letter counts in the middle of a sentence, not at its start', () => {
  assert.deepEqual(wordsIn('Faget var nyttig. Jeg likte Tverrfag-seminaret').map((w) => w.word), ['Tverrfag-seminaret']);
});

test('places, universities and course codes say why they were found', () => {
  assert.deepEqual(reasonsFor('Tromsø', false), ['place']);
  assert.deepEqual(reasonsFor('NTNU', true), ['institution']);
  assert.deepEqual(reasonsFor('EXPHIL1000', true), ['course']);
  assert.equal(kindFor(['name']), 'person');
  assert.equal(kindFor(['institution']), 'place');
  assert.equal(kindFor(['course']), 'course');
  assert.equal(kindFor(['capital']), 'detail');
});

test('each word shows its uses and how many students used it; own text counts no student', () => {
  const rows = findWords([
    { text: 'Jeg snakket med Kari om faget.', personId: 's1' },
    { text: 'Kari og jeg tok SOS1001 i Bergen.', personId: 's2' },
    { text: 'Memo: Kari sier mye.', personId: null },
  ]);
  const kari = rows.find((r) => r.key === 'kari');
  assert.equal(kari.uses, 3);
  assert.equal(kari.students, 2);
  assert.equal(rows[0].key, 'kari');
  assert.ok(rows.some((r) => r.key === 'sos1001' && r.kind === 'course'));
  assert.ok(rows.some((r) => r.key === 'bergen' && r.kind === 'place'));
});

test('words and phrases the person adds are found as whole words, in any case', () => {
  assert.equal(phraseIn('Den eneste samiske studenten. Samiske studenter', 'samiske').length, 2);
  assert.equal(phraseIn('samiskeste', 'samiske').length, 0);
  const rows = findWords([{ text: 'Den eneste samiske studenten i klassen.', personId: 's1' }], ['eneste samiske']);
  assert.deepEqual(rows.map((r) => [r.key, r.reasons]), [['eneste samiske', ['own']]]);
});

test('a word that also appears in small letters is not flagged for its capital alone', () => {
  const rows = findWords([
    { text: 'Det var fint, sa hun. Men Jeg tror at Canvas-siden hjalp.', personId: 's1' },
    { text: 'Jeg vet ikke, men det hjalp.', personId: 's2' },
    { text: 'Og jeg likte det.', personId: 's3' },
  ]);
  assert.deepEqual(rows.map((r) => r.key), ['canvas-siden']);
});

test('a word of your own shows on the list even before it is found', () => {
  const rows = findWords([{ text: 'Ingenting her.', personId: 's1' }], ['eneste samiske']);
  assert.deepEqual(rows.map((r) => [r.key, r.uses]), [['eneste samiske', 0]]);
});

const texts = [
  { text: 'Jeg snakket med Kari og Ole. Kari var flink.', personId: 's1' },
  { text: 'Ole sa det per uke, i Bergen.', personId: 's2' },
  { text: 'Memo: Kari sier mye.', personId: null },
];
const rowOf = (key) => findWords(texts).find((r) => r.key === key);

test('a placeholder is numbered per kind within one student, and the same word keeps its label', () => {
  const deid = new Deidentification();
  deid.replace(rowOf('kari'), texts);
  deid.replace(rowOf('ole'), texts);
  assert.equal(deid.shown(texts[0].text, 's1'), 'Jeg snakket med [person 1] og [person 2]. [person 1] var flink.');
  assert.equal(deid.shown(texts[1].text, 's2'), '[person 1] sa det per uke, i Bergen.');
  assert.equal(deid.shown(texts[2].text, null), 'Memo: [person 1] sier mye.');
  assert.deepEqual(deid.labelsOf('ole'), ['[person 1]', '[person 2]']);
});

test('a name found by its capital letter never takes the ordinary word', () => {
  const deid = new Deidentification();
  const per = { key: 'per', word: 'Per', reasons: ['name'], kind: 'person', places: [{ i: 0, start: 0, length: 3 }] };
  deid.replace(per, [{ text: 'Per kom', personId: 's1' }]);
  assert.equal(deid.shown('Per kom to ganger per uke', 's1'), '[person 1] kom to ganger per uke');
});

test('a label can be rewritten, but not to one holding the word', () => {
  const deid = new Deidentification();
  deid.replace(rowOf('kari'), texts);
  assert.equal(deid.relabel('kari', 'a lecturer'), '[a lecturer]');
  assert.equal(deid.shown(texts[0].text, 's1'), 'Jeg snakket med [a lecturer] og Ole. [a lecturer] var flink.');
  assert.throws(() => deid.relabel('kari', 'lecturer Kari'), /holds the word/);
  deid.unlabel('kari');
  assert.equal(deid.labelFor('kari', 's1'), '[person 1]');
});

test('placeholders travel with the project, and undo shows the word again', () => {
  const deid = new Deidentification();
  deid.replace(rowOf('bergen'), texts);
  const again = Deidentification.fromJSON(JSON.parse(JSON.stringify(deid)));
  assert.equal(again.shown(texts[1].text, 's2'), 'Ole sa det per uke, i [place 1].');
  assert.ok(again.isChecked('bergen'));
  again.unreplace('bergen');
  assert.equal(again.shown(texts[1].text, 's2'), texts[1].text);
});

test('use by use: only the uses chosen are replaced, and the word is checked once every use is decided', () => {
  const paras = [
    { text: 'Kari kom. Så kom Kari igjen.', personId: 's1', id: 'a1' },
    { text: 'Memo om Kari.', personId: null },
  ];
  const deid = new Deidentification();
  const row = findWords(paras).find((r) => r.key === 'kari');
  deid.replaceByUse(row, paras);
  assert.equal(deid.shown(paras[0].text, 's1', 'a1'), paras[0].text);
  assert.equal(deid.shown(paras[1].text, null, null), 'Memo om [person 1].');
  const uses = deid.usesOf('kari', paras);
  assert.deepEqual(uses.map((u) => u.useId), ['a1#1', 'a1#2']);
  deid.decideUse('kari', 'a1#2', 'replace', paras);
  assert.equal(deid.isChecked('kari'), false);
  assert.equal(deid.shown(paras[0].text, 's1', 'a1'), 'Kari kom. Så kom [person 1] igjen.');
  deid.decideUse('kari', 'a1#1', 'keep', paras);
  assert.equal(deid.isChecked('kari'), true);
});

test('a word found by its capital letter also counts its uses at the start of a sentence', () => {
  const rows = findWords([{ text: 'Vi brukte Teams mye. Teams var greit.', personId: 's1' }]);
  assert.equal(rows.find((r) => r.key === 'teams').uses, 2);
});

test('a word nearly always at the start of a sentence is an ordinary word', () => {
  const texts = [{ text: 'Det var bra, Ja altså.', personId: 's1' }, ...Array.from({ length: 6 }, (_, k) => ({ text: 'Ja, det var bra.', personId: `t${k}` }))];
  assert.equal(findWords(texts).some((r) => r.key === 'ja'), false);
});

test('the detail that says which one goes with "the only one", so it does not stay readable', () => {
  const found = (text) => findWords([{ text, personId: 's1', where: 'answer' }]).filter((r) => r.reasons.includes('only')).map((r) => r.key);
  assert.deepEqual(found('Som den eneste samiske studenten ble jeg spurt.'), ['den eneste samiske']);
  assert.deepEqual(found('I was the only Sami student in my year.'), ['the only sami student']);
  assert.deepEqual(found('Eg var den einaste frå mitt studium.'), ['den einaste']);
  assert.deepEqual(found('It was the only reason.'), []);
  const deid = new Deidentification();
  const answer = { text: 'Jeg var den eneste. Som den eneste samiske studenten ble jeg spurt.', personId: 's1', where: 'answer' };
  for (const row of findWords([answer])) if (row.reasons.includes('only')) deid.replace(row, [answer]);
  assert.doesNotMatch(deid.shown(answer.text, 's1'), /eneste|samiske/);
});

test('words that say someone was the only one are found; "det eneste", about a thing, is not', () => {
  const texts = [{ text: 'Jeg var den eneste fra mitt studium. Det var det eneste tidspunktet.', personId: 's1', where: 'answer' }];
  assert.deepEqual(findWords(texts).map((r) => [r.key, r.reasons, r.uses]), [['den eneste', ['only'], 1]]);
  assert.ok(wordsToCheckIn('I was the only one there', new Map([['the only one', false]])).some((p) => p.check && p.text === 'the only one'));
});

test('looking through the answers ahead finds the same words, and stops for another file', async () => {
  const { findWords, lookThroughAhead } = await import('../src/core/deidentify.js');
  const texts = Array.from({ length: 90 }, (_, i) => `Svar ${i}. Vi møtte Kari i Oslo, og EXPHIL${1000 + i} var fint.`);
  const asked = texts.map((text, i) => ({ text, personId: `s${i}`, where: 'answer' }));
  const before = findWords(asked);
  let pauses = 0;
  await lookThroughAhead(texts, async () => { pauses += 1; });
  assert.ok(pauses > 1, 'a few answers at a time');
  assert.deepEqual(findWords(asked), before);
  let goOn;
  const first = lookThroughAhead(texts, () => new Promise((go) => { goOn = go; }));
  await lookThroughAhead(['Bergen'], async () => {});
  goOn();
  await first;
  assert.deepEqual(findWords([{ text: 'Vi var i Bergen', personId: 's1', where: 'answer' }]).map((r) => r.word), ['Bergen']);
});

// 28 Dec 2026 (backlog 25.1, 14.1): the step says how each word stands in the
// texts as they show, not what was decided about it.
const standing = (deid, list, own = []) => deid.standing(findWords(list, own), list);

test('how a word stands is counted in the texts as they show', () => {
  const list = [
    { text: 'Kari kom, og kari gikk. Karis bok lå igjen hos Kari Berg.', personId: 's1', id: 'a' },
    { text: 'Memo: Kari sier mye.', personId: null },
  ];
  const deid = new Deidentification();
  assert.deepEqual(standing(deid, list).kari, { readable: 4, replaced: 0, small: 0 }, 'the name in small letters is the name too');
  deid.replace(findWords(list).find((r) => r.key === 'kari'), list);
  assert.deepEqual(standing(deid, list).kari, { readable: 0, replaced: 4, small: 0 });
  assert.doesNotMatch(deid.shown(list[0].text, 's1', 'a'), /kari(?!s)/i);
});

test('a name that is also an ordinary word leaves the ordinary word, and says so until it is included', () => {
  const list = [{ text: 'Det sa Per. Og Per ba om fem timer per uke.', personId: 's1', id: 'a' }];
  const deid = new Deidentification();
  assert.deepEqual(standing(deid, list).per, { readable: 2, replaced: 0, small: 0 });
  deid.replace(findWords(list).find((r) => r.key === 'per'), list);
  assert.deepEqual(standing(deid, list).per, { readable: 0, replaced: 2, small: 1 });
  deid.replaceSmallLetters('per', list);
  assert.deepEqual(standing(deid, list).per, { readable: 0, replaced: 3, small: 0 });
});

test('every use a rule finds is replaced, whatever its letters', () => {
  const list = [{ text: 'Vi dro til alta. I Alta tok jeg EXPHIL1000, ja exphil1000. Den eneste jenta var meg. Jeg er den eneste.', personId: 's1', id: 'a' }];
  const deid = new Deidentification();
  for (const row of findWords(list)) deid.replace(row, list);
  assert.doesNotMatch(deid.shown(list[0].text, 's1', 'a'), /alta|exphil|den eneste/i);
  assert.ok(Object.values(standing(deid, list)).every(({ readable, small }) => !readable && !small));
});

test('a word that is nowhere is neither readable nor replaced, also when replaced earlier', () => {
  const list = [{ text: 'Vi bor på Grønland.', personId: 's1', id: 'a' }];
  const deid = new Deidentification({ own: ['Tøyen'] });
  deid.replace(findWords(list, ['Tøyen']).find((r) => r.key === 'tøyen'), list);
  assert.deepEqual(standing(deid, list, ['Tøyen'])['tøyen'], { readable: 0, replaced: 0, small: 0 });
});

test('the field says where a typed word can be read, and which longer words it leaves', () => {
  const list = [
    { text: 'Vi møttes på Tøyen, ved Tøyenbadet.', personId: 's1', id: 'a' },
    { text: 'tøyen er fint.', personId: 's2', id: 'b' },
  ];
  const deid = new Deidentification({ own: ['Tøyen'] });
  const before = deid.lookUp('Tøyen', list);
  assert.deepEqual([before.readable.length, before.replaced, before.students, before.longer], [2, 0, 2, ['Tøyenbadet']]);
  deid.replace(findWords(list, ['Tøyen']).find((r) => r.key === 'tøyen'), list);
  const after = deid.lookUp('Tøyen', list);
  assert.deepEqual([after.readable.length, after.replaced], [0, 2]);
  assert.equal(deid.lookUp('Majorstua', list).readable.length, 0);
});

test('ordinary words are not taken for places: "fra nord", "vid"', () => {
  assert.deepEqual(reasonsFor('nord', false), []);
  assert.deepEqual(reasonsFor('Nord', false), ['institution']);
  assert.deepEqual(reasonsFor('vid', false), []);
  assert.deepEqual(reasonsFor('oslo', false), ['place'], 'a place that is no other word is still found in small letters');
});

test('a name with s is found also at the start of a sentence', () => {
  assert.deepEqual(reasonsFor('Karis', true), ['name']);
});

test('deciding use by use on a replaced word starts with every use replaced', () => {
  const list = [{ text: 'Kari kom. Så kom Kari igjen.', personId: 's1', id: 'a' }];
  const deid = new Deidentification();
  const row = findWords(list).find((r) => r.key === 'kari');
  deid.replace(row, list);
  deid.replaceByUse(row, list);
  assert.doesNotMatch(deid.shown(list[0].text, 's1', 'a'), /Kari/);
  assert.ok(deid.isChecked('kari'));
});
