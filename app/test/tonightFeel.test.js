// Lane D feel check of the screens that landed on 9 Dec (rounds 63, 65, 73).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sourceOf } from './sourceText.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('Merge from Possible duplicates marks the kept code in the list and keeps the cursor there', () => {
  const actions = read('../src/ui/coding/workspace/codebookActions.js');
  assert.match(actions, /cueMotion\(`\.codeRows \[data-code-row="\$\{CSS\.escape\(result\.into\)\}"\]`\)/);
  assert.match(actions, /this\.focusNext\(`codeRow-\$\{result\.into\}`\)/);
  assert.match(sourceOf('ui/coding/readCodeTab.js'), /wireDuplicates\(body, ws\);/);
  assert.match(sourceOf('ui/coding/possibleDuplicates.js'), /inList: !onBoard, onBoard/);
});

test('an answer placed on a property range is marked where it landed', () => {
  const ui = read('../src/ui/coding/propertyAnswers.js');
  assert.match(ui, /data-prop-strip="\$\{esc\(keyOf\(category, property\)\)\}"/);
  assert.match(ui, /cueMotion\(`\[data-prop-strip=.*\.rangeZone\[data-zone=/);
});

test('the whole matrix keeps its scroll place when the same sheet is drawn again', () => {
  const whole = read('../src/ui/coding/matrixTab.js').split('function renderWhole')[1];
  assert.ok(whole.indexOf('wireMatrix(') > whole.indexOf('body.innerHTML'));
  assert.match(read('../src/ui/matrixView.js'), /keepTablePlace\(box/);
  assert.match(read('../src/ui/wideTable.js'), /frame\.scrollTop = at\.top; frame\.scrollLeft = at\.left;/);
});
