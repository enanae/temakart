// Version 1.1 (plan 4, week 6): the app looks like one app. Two corners,
// one chip, one tag and one wash each for "open or shown" and "chosen".
// These tests keep a new screen from bringing its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const SRC = new URL('../src/', import.meta.url);
const sheets = readdirSync(SRC, { recursive: true }).filter((f) => f.endsWith('.css'));
const css = sheets.map((f) => readFileSync(new URL(f, SRC), 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: selector.trim(), body }));

const CHIPS = ['code', 'chip', 'codeChip', 'relChip', 'lineChip', 'termWord', 'formJump', 'formApart'];
const isChip = (selector) => CHIPS.some((name) => new RegExp(`\\.${name}$`).test(selector));

test('there are two corners: a box or control, and a thing inside one', () => {
  const corners = [...css.matchAll(/border-radius:\s*([^;}]+)/g)].flatMap((m) => m[1].trim().split(/\s+(?![^(]*\))/));
  assert.ok(corners.length > 100, 'found the corners');
  const other = corners.filter((c) => !['var(--r)', 'var(--r-s)', 'var(--round)', '50%', '0'].includes(c));
  assert.deepEqual([...new Set(other)], [], 'use --r or --r-s; 50% and --round are for circles only');
});

test('a chip gets its shape from chips.css, and an area file only gives it a colour', () => {
  const shaped = rules.filter(({ selector, body }) => selector.split(',').some((s) => isChip(s.trim()))
    && /(^|;)\s*(border-radius|font|font-weight:(?!400)|background|padding(?!:2px 8px))\s*:/.test(body));
  assert.deepEqual(shaped.map((r) => r.selector).filter((s) => !s.startsWith(':is(') && !s.startsWith('button:is(')), []);
});

test('open or selected is one wash; only a theme keeps its own colour', () => {
  const selected = rules.filter(({ selector }) => /(\.on|\.shown|\.sel|\.chosen|\[aria-(pressed|selected)="true"\]|\[aria-current[^\]]*\])$/.test(selector));
  assert.ok(selected.length > 10, 'found the selected rules');
  const own = selected.filter(({ body }) => /background:color-mix\((?!in srgb,var\(--hl)|inset \d+px 0 0/.test(body)).map((r) => r.selector);
  assert.deepEqual(own, [], 'use --shown (open or selected)');
});

test('greys and blues come from the tokens, not from a colour of their own', () => {
  const tokens = rules.filter((r) => r.selector.startsWith(':root')).map((r) => r.body).join(';');
  const loose = rules.filter((r) => !r.selector.startsWith(':root')).flatMap((r) => [...r.body.replace(/url\([^)]*\)/g, '').matchAll(/#[0-9a-f]{3,8}\b/gi)].map((m) => `${r.selector}: ${m[0]}`));
  assert.match(tokens, /--fill:/);
  assert.deepEqual(loose.filter((l) => !/: #(fff|000)$/i.test(l)), []);
});

// Round 23: a theme's name read like the white buttons beside it.
test('a button that opens a theme wears that theme’s highlighter', () => {
  for (const [file, name] of [['categoriesTab', 'catTileName'], ['reviewTab', 'reviewColName'], ['saturationTab', 'satRow'], ['accountsBoard', 'reviewColName']]) {
    const source = readFileSync(new URL(`ui/coding/${file}.js`, SRC), 'utf8');
    const button = source.split('\n').find((line) => line.includes('<button') && line.includes(name));
    assert.match(button, /themeName/, file);
  }
});

// Plan 5, week 6: boxes in a step stopped at eleven different widths.
test('what stands in a step has two widths: text and forms, or the whole step', () => {
  const wide = rules.flatMap(({ selector, body }) => [...body.matchAll(/(?:^|;)max-width:(\d+)px/g)].filter((m) => Number(m[1]) >= 640).map((m) => `${selector}: ${m[1]}`));
  assert.deepEqual(wide.filter((w) => !/Dialog|relateColumn/.test(w)), [], 'use var(--w-text), or no max-width');
  assert.match(css, /--w-text:760px/);
});
