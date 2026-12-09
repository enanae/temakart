// Round 5, S1: on a phone the move bar (Back, Mixed order, Most different)
// lies over the page at the bottom. Nothing in the page may be drawn on top
// of it, or a tap on "Mixed order" lands on "Apply code".
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

function phoneBlocks() {
  const blocks = [];
  for (const m of css.matchAll(/@media \(max-width:600px\)\{/g)) {
    let depth = 1; let i = m.index + m[0].length;
    for (; depth && i < css.length; i++) depth += css[i] === '{' ? 1 : css[i] === '}' ? -1 : 0;
    blocks.push(css.slice(m.index + m[0].length, i - 1));
  }
  return blocks.join('\n');
}
const zOf = (text, selector) => {
  const rule = [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, s]) => s.trim() === selector).pop();
  const z = rule?.[2].match(/z-index:([^;]+)/)?.[1];
  return z;
};

test('on phones the code form and its codes have no z-index of their own', () => {
  assert.equal(zOf(phoneBlocks(), '.read2 .codeDock'), 'auto'); // round 15: the codes and the field are one dock
});

test('on phones the move bar lies above every layer the page uses in its flow', () => {
  const bar = Number(zOf(phoneBlocks(), '.moveBar'));
  const inFlow = [...css.matchAll(/([^{}]+)\{([^{}]*position:(?:sticky|relative)[^{}]*)\}/g)]
    .map(([, s, body]) => ({ s: s.trim(), z: Number(body.match(/z-index:(\d+)/)?.[1] ?? 0) }));
  for (const r of inFlow) assert.ok(r.z < bar, `${r.s} z-index ${r.z} reaches the move bar (${bar})`);
});
