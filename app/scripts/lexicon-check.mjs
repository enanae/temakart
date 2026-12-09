// Design round 63 (story B6): draw the stratified sample of word forms for
// the hand check (scripts/lexicon-check.mjs answers.json out.json seed).
// answers.json is a JSON array of answer texts, read locally; never commit
// one made from a real file.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { parseLexicon, lemmaRule, wanted, JOIN } from '../src/core/lemmas.js';
import { STOP_WORDS } from '../src/core/stopWords.js';
const [,, input, out, seedArg] = process.argv;
const texts = JSON.parse(fs.readFileSync(input, 'utf8'));
const WORD = /\p{L}[\p{L}\p{N}-]*/gu;
const t0 = performance.now();
const raw = zlib.gunzipSync(fs.readFileSync(new URL('../public/lexicon/nb-forms.txt.gz', import.meta.url))).toString('utf8');
const tokens = []; const count = new Map(); const ctx = new Map();
for (const t of texts) { const ws = (t.match(WORD) ?? []).map((w) => w.toLocaleLowerCase('nb')); ws.forEach((w, i) => { tokens.push([w, ws[i - 1]]); count.set(w, (count.get(w) ?? 0) + 1); if (!ctx.has(w)) ctx.set(w, { before: ws[i - 1], line: ws.slice(Math.max(0, i - 4), i + 5).join(' ') }); }); }
const vocab = new Set(count.keys());
const lex = parseLexicon(raw, wanted(vocab));
const rule = lemmaRule(lex);
const ms = performance.now() - t0;
let seed = Number(seedArg ?? 7); const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (arr, n) => { const a = [...arr]; const o = []; while (a.length && o.length < n) o.push(a.splice(Math.floor(rnd() * a.length), 1)[0]); return o; };
const words = [...vocab].filter((w) => !STOP_WORDS.includes(w));
const info = (w) => { const c = ctx.get(w); const r = rule.why(w, c.before); return { w, n: count.get(w), head: r.lemma, why: r.why, readings: r.readings, line: c.line }; };
const used = new Set(); const take = (label, list, n) => pick(list.filter((w) => !used.has(w)), n).map((w) => { used.add(w); return { stratum: label, ...info(w) }; });
const byFreq = [...words].sort((a, b) => count.get(b) - count.get(a));
const rows = [
  ...take('frequent', byFreq.slice(0, 60), 25),
  ...take('two readings in lexicon', words.filter((w) => (lex.forms.get(w) ?? []).length > 1), 15),
  ...take('compound (not in lexicon)', words.filter((w) => rule.why(w).why === JOIN.COMPOUND), 15),
  ...take('unknown to lexicon', words.filter((w) => rule.why(w).why === JOIN.AS_WRITTEN && !lex.forms.has(w) && !lex.lemmas.has(w)), 10),
  ...take('verb forms -te/-de/-t/strong', words.filter((w) => /(te|de|tt|kk|ok|t)$/.test(w) && rule.head(w) !== w), 10),
  ...take('used once', words.filter((w) => count.get(w) === 1), 25),
];
fs.writeFileSync(out, JSON.stringify({ ms, vocab: vocab.size, tokens: tokens.length, rows }, null, 1));
console.log('vocab', vocab.size, 'parse ms', ms.toFixed(0), 'rows', rows.length);
