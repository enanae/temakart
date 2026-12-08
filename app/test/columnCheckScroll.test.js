// Two-week plan C1: the column check has one scroll area (the page), not
// three. On a short laptop (1366 by 768) the list and the side each scrolled
// inside the page, which itself scrolled. Measured with scripts in the
// browser; this guards the rules that caused it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const rule = (selector) => [...css.matchAll(new RegExp(`(?:^|[}/\\n])\\s*${selector.replace('.', '\\.')}\\{([^}]*)\\}`, 'g'))].map((m) => m[1]).join(';');

test('the column list and its side do not scroll on their own', () => {
  for (const selector of ['.colList', '.colSide']) {
    assert.doesNotMatch(rule(selector), /overflow(-y)?:\s*(auto|scroll)/, `${selector} scrolls inside the page`);
    assert.doesNotMatch(rule(selector), /max-height/, `${selector} is capped in height`);
  }
  assert.match(rule('.colSide'), /position:sticky/, 'the student stays beside the list while the page scrolls');
});
