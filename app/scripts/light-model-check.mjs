// Checks that the light embedding model gives the same numbers as the full
// one for the made-up interviews (and a few hand-written lines), one
// paragraph at a time. Runs in Node, on the files the build writes.
//
//   npm run build && node scripts/light-model-check.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env, pipeline } from '@huggingface/transformers';

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const SAME = 0.9999; // cosine; float rounding alone stays far above this
const EXTRA = ['Tverrfaglighet gir meg et nytt blikk på mitt eget fag 😊', 'Det er vanskelig å samarbeide når språket er ulikt – “sjargong”',
  'Mun lean oahppan ollu čuoggáid', 'Æ, ø og å; café, naïve, Zürich', 'Немного по-русски'];

// Joins a model's parts from dist/ into a folder transformers.js can read.
function unpack(manifestName, folder) {
  const manifest = JSON.parse(fs.readFileSync(path.join(DIST, 'model', manifestName)));
  for (const [file, entry] of Object.entries(manifest.files)) {
    const target = path.join(folder, manifest.modelId, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, Buffer.concat(entry.parts.map((part) => fs.readFileSync(path.join(DIST, part)))));
  }
  return manifest.modelId;
}

function paragraphs() {
  const csv = fs.readFileSync(path.join(DIST, 'test-data/test-interviews.csv'), 'utf8');
  return [...new Set(csv.split(/\n|","|",|,"/).map((s) => s.replace(/^"|"$/g, '').trim()).filter((s) => s.length > 20))];
}

const cosine = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const isLatin = (text) => !/[Ͱ-ϿЀ-ӿ　-鿿]/.test(text);

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'light-model-'));
try {
  env.allowRemoteModels = false;
  env.localModelPath = folder;
  const full = await pipeline('feature-extraction', unpack('manifest.json', folder), { dtype: 'q8' });
  const light = await pipeline('feature-extraction', unpack('manifest-latin.json', folder), { dtype: 'q8' });
  const texts = [...paragraphs(), ...EXTRA];
  const differ = [];
  for (const text of texts) {
    const [a] = (await full([text], { pooling: 'mean', normalize: true })).tolist();
    const [b] = (await light([text], { pooling: 'mean', normalize: true })).tolist();
    const c = cosine(a, b);
    if (c < SAME) differ.push({ text: text.slice(0, 40), cosine: c.toFixed(4), latin: isLatin(text) });
  }
  const latinDiffer = differ.filter((d) => d.latin);
  console.log(`${texts.length} texts, ${texts.length - differ.length} the same, ${differ.length} differ`);
  for (const d of differ) console.log(`  ${d.latin ? 'LATIN ' : ''}${d.cosine}  ${d.text}`);
  if (latinDiffer.length) throw new Error(`${latinDiffer.length} texts in Latin letters differ`);
  console.log('ok  the light model reads text in Latin letters exactly as the full model');
} finally {
  fs.rmSync(folder, { recursive: true, force: true });
}
