// Terminology gate (6 Dec 2026). Ane: "Give" passed as a button label
// although it is neither a research term nor a word users expect. These
// tests stop a new label from reaching the app without a named source.
//
// Every label a person sees (buttons, headings, menu and field names,
// tooltips, screen reader names, audit trail lines) must be listed in
// test/labels.txt with where the word comes from. When this test fails on
// a new label:
//   1. Look the term up in /mnt/project-files/reference/terminology.md
//      (the project's terminology guide) or the field's literature.
//   2. Add one line to labels.txt: the label, a tab, then its source:
//        guide                 a row of the terminology guide
//        field: <who uses it>  e.g. field: Charmaz 2014
//        software: <tools>     e.g. software: NVivo, ATLAS.ti
//        plain: <why>          an everyday word with no field term
//   3. If the term is new to the guide, add it to the guide too.
// Print the current labels with: node scripts/visibleLabels.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { appLabels, appText, bareLabel, labelsInPiece, stringPieces } from '../scripts/visibleLabels.mjs';

const SRC = new URL('../src/', import.meta.url).pathname;
const LIST = new URL('./labels.txt', import.meta.url).pathname;
const SOURCE = /^(baseline 2026-12-06|guide|field: \S.*|software: \S.*|plain: \S.*)$/;

const listed = () => {
  const rows = new Map();
  for (const line of readFileSync(LIST, 'utf8').split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [label, source = ''] = line.split('\t');
    rows.set(label, source.trim());
  }
  return rows;
};

// Words the terminology guide rules out: invented metaphors, and "give"
// for applying a code. Checked in every sentence a person can read.
const NEVER = [
  [/\b(give|gives|gave|given|giving)\b/i, 'say "apply code" / "code" (guide: Applying a code)'],
  [/\bcarry(ing)? on\b/i, 'say "Continue"'],
  [/\b(bring|brings|brought|bringing) (in|back)\b/i, 'say "Import" or "Export"'],
  [/\b(raise|raises|raised|raising)\b/i, 'say "Choose focused codes"'],
  [/\b(fold|folds|folded|unfold|unfolded) (into|in|away)\b/i, 'say "Group under" or "collapse"'],
  [/\bsift\b/i, 'say "Code the remaining answers"'],
  [/\bgrow (a|the) theme\b/i, 'say "Theme suggestions"'],
  [/\blens(es)?\b/i, 'say "Corpus tools" or "Computational tools"'],
  [/\b(tag|tags|tagged|tagging)\b/i, 'say "code"'],
  [/\bproposals?\b/i, 'say "suggestions"'],
  [/\bquiet(er)?\b/i, 'never write quiet/quieter'],
  [/\bcode cards?\b|\bon the card\b/i, 'say "codebook entry"'],
  [/\bmeaning model\b/i, 'say "embedding model"'],
  [/\bby meaning\b/i, 'say "similar answers" or "clustering"'],
];
// A piece of prose, not an id, class name, selector or internal status
// such as 'gave up': it starts with a capital, or runs to three words.
const isProse = (text) => /^[A-Z“]/.test(text) || text.trim().split(/\s+/).length >= 3;

test('the label finder reads labels out of templates, with values as …', () => {
  const pieces = stringPieces('const a = `<button class="x" title="Hi “${esc(c)}”">Apply code “${x ? `${y}` : \'z\'}”</button>`; // Give\nconst b = /`[^`]*`/g; const c = \'Undo\';');
  assert.deepEqual(pieces.map(labelsInPiece).flat(), ['Apply code “…”', 'Hi “…”']);
  assert.ok(pieces.includes('Undo'));
  assert.equal(bareLabel('Undo'), 'Undo');
  assert.equal(bareLabel('btn small'), null);
  assert.equal(bareLabel('A whole sentence. Then another.'), null);
});

test('every label in the app is in labels.txt, with a source', () => {
  const rows = listed();
  const missing = [...appLabels(SRC)].filter(([label]) => !rows.has(label))
    .map(([label, files]) => `${label}\t(in ${[...files].join(', ')})`);
  assert.deepEqual(missing, [], 'New labels need a line in test/labels.txt with their source (see the top of this test).');
  const noSource = [...rows].filter(([, source]) => !SOURCE.test(source)).map(([label]) => label);
  assert.deepEqual(noSource, [], 'These rows of labels.txt have no source of a known kind (guide, field:, software:, plain:).');
});

test('labels.txt lists no label the app no longer has', () => {
  const now = appLabels(SRC);
  const stale = [...listed().keys()].filter((label) => !now.has(label));
  assert.deepEqual(stale, [], 'Remove these rows from test/labels.txt.');
});

test('no sentence in the app uses a word the terminology guide rules out', () => {
  const hits = [];
  for (const { where, text } of appText(SRC)) {
    if (!isProse(text)) continue;
    for (const [word, instead] of NEVER) {
      const m = word.exec(text);
      if (m) hits.push(`${where}: “${m[0]}” in “${text.slice(Math.max(0, m.index - 40), m.index + 40)}”: ${instead}`);
    }
  }
  assert.deepEqual(hits, []);
});
