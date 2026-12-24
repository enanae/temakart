// Code health B (plan 2): the grouping step's other views, tested on what
// they render rather than on how their source is written.
import test from 'node:test';
import assert from 'node:assert/strict';
import { beside, notYet } from '../src/ui/coding/categoryViews.js';
import { noCodesYet } from '../src/ui/coding/categoriesTab.js';
import { sourceOf } from './sourceText.js';
import { wordsFor, codeNoun } from '../src/core/methodWords.js';
import { groupWords } from '../src/core/methods.js';

const category = (id, name, codes) => ({ id, name, codes, colour: '--hl1' });

const method = { id: 'ta', kind: 'reflexive' };

function workspace({ mine = [], theirs = [], codes = 3 } = {}) {
  return {
    project: {
      method,
      words: wordsFor(method),
      codeNoun: codeNoun(method),
      categories: { ordered: () => mine },
      coders: { partner: { name: 'Kari', fileName: 'kari.xlsx', groups: theirs }, groupings: {} },
      codes: { names: () => Array.from({ length: codes }, (_, k) => `code ${k}`) },
    },
    routeNav: { current: 1, steps: [{ label: 'Generating initial themes', number: 3, home: { tab: 'categories' } }, { label: 'Defining and naming themes', number: 4, home: { tab: 'categories', view: 'define' } }] },
  };
}

// The rows of the role="table", each as the roles found in it, in order.
function rowRoles(html) {
  return html.split('role="row">').slice(1).map((row) => [...row.matchAll(/role="([a-z]+)"/g)].map(([, role]) => role));
}

test('Side by side: every row of the table holds only cells, the record line too', () => {
  const ws = workspace({
    mine: [category('a', 'Working together', ['teamwork', 'roles']), category('b', 'Learning', ['skills'])],
    theirs: [{ name: 'Teamwork', codes: ['teamwork'] }, { name: 'Skills', codes: ['skills'] }],
  });
  const html = beside(ws);
  const rows = rowRoles(html);
  assert.equal(rows.length, 3, 'a head row and one row per partner category');
  assert.deepEqual(rows[0], ['columnheader', 'columnheader', 'columnheader']);
  // Inside the record cell sits the group of record buttons; nothing else.
  for (const roles of rows.slice(1)) assert.deepEqual(roles.filter((r) => r !== 'group'), ['cell', 'cell', 'cell']);
  assert.match(html, /Same codes/, 'a row where both sides hold the same codes says so, as a cell');
  assert.match(html, /Kept<\/button>/, 'a row that differs offers the record buttons');
});

test('a view with nothing to show yet says so in the ready line, with a way to the step that makes it', () => {
  const ws = workspace();
  const html = notYet(ws, 'Names and definitions are written for each of your themes.');
  assert.match(html, /class="readyLine/);
  assert.ok(html.includes(`You have 3 codes and no ${groupWords(ws.project.method).many} yet.`));
  assert.match(html, /Open step 3, Generating initial themes/);
});

// Plan 9 part 2: Main categories comes before coding in Mayring's deductive
// analysis, so "codes you apply while coding" are not what it waits for.
test('where codes are written before coding, a grouping step without codes offers the step that writes them', () => {
  const at = (method, current, steps) => ({ project: { method, words: wordsFor(method) }, routeNav: { current, steps } });
  const codebook = { tool: 'codeCards', label: 'Coding guideline', number: 2, home: { tab: 'codebook' } };
  const grouping = { tool: 'categories', label: 'Main categories', number: 3, home: { tab: 'categories' } };
  const html = noCodesYet(at({ id: 'dca', kind: 'mayringDeductive' }, 1, [codebook, grouping]));
  assert.match(html, /Write them in “Coding guideline” first\./);
  assert.match(html, /Open step 2, Coding guideline/);
  assert.match(noCodesYet(at(method, 1, [codebook, grouping])), /Codes you apply while coding show up here/);
});

test('an answer counts as opened for coding when a coding step shows it, not when the project loads', () => {
  const source = sourceOf('ui/coding/codingWorkspace.js');
  assert.match(source, /if \(this\.tab === 'code' && this\.answers\[this\.current\]\) this\.markRead\(this\.current\)/);
  assert.doesNotMatch(source, /if \(!opening\) this\.markRead/);
});
