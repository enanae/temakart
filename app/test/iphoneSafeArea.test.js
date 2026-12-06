// iPhone review (6 Dec): opened from the Home Screen the page fills the whole
// screen (viewport-fit=cover, display standalone), so every padding of the top
// bar must keep it clear of the clock and the Dynamic Island.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');

test('every top-bar padding keeps clear of the status bar', () => {
  const rules = [...css.matchAll(/\.top\{[^}]*padding-(?:block|top)[^;}]*/g)].map((m) => m[0]);
  assert.ok(rules.length > 0);
  for (const rule of rules) assert.match(rule, /safe-area-inset-top/, rule);
});

// iPhone review 2: bars fixed to the bottom of a phone screen sit above the
// home indicator, so each one takes the bottom safe area into account.
test('every bar fixed to the bottom keeps clear of the home indicator', () => {
  const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/[^{}]+\{[^{}]*\}/g)].map((m) => m[0].trim())
    .filter((rule) => /position:fixed/.test(rule) && /[{;]\s*bottom:/.test(rule) && !/[{;]\s*top:/.test(rule));
  assert.ok(rules.some((rule) => rule.includes('.moveLine')), 'Move to bar is fixed on a phone');
  for (const rule of rules) assert.match(rule, /safe-area-inset-bottom/, rule);
});
