// Backlog 7.2 (button rule, design round 37): the 2 px ink ring means
// keyboard focus and nothing else. Pressed, picked, chosen, lifted and
// hovered things use a wash, so focus can always be told apart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

// Splits a selector list at its own commas, not those inside :is() or :not().
function topLevel(selector) {
  const parts = [];
  let depth = 0, start = 0;
  [...selector].forEach((ch, i) => {
    if (ch === '(') depth += 1;
    else if (ch === ')') depth -= 1;
    else if (ch === ',' && depth === 0) { parts.push(selector.slice(start, i)); start = i + 1; }
  });
  return [...parts, selector.slice(start)];
}

test('only focus draws the ink ring', () => {
  const rules = css.match(/[^{}]+\{[^{}]*outline:2px solid var\(--ink\)[^}]*\}/g) ?? [];
  for (const rule of rules) {
    const selector = rule.slice(0, rule.indexOf('{')).split('}').pop().trim();
    for (const part of topLevel(selector)) assert.match(part, /:focus(-visible|-within)?\b|:focus/, `not a focus rule: ${part.trim()}`);
  }
});
