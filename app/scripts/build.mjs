// Builds the static site into dist/. Everything the app needs is copied in,
// so the browser never has to ask another website for anything.
//
//   node scripts/build.mjs        build once
//   node scripts/build.mjs --dev  build, watch src/, serve on http://localhost:8000
//                                 and reload the page when a file changes
//   node scripts/build.mjs --offline  build the offline copy (no check for
//                                 newer versions); scripts/offline-bundle.sh zips it
//
// Large files (the model, its tokenizer and the WebAssembly runtime) are cut
// into parts of at most PART_BYTES, because some hosts limit file size.
// The app joins them again in memory (src/embed/chunkedFile.js). Parts are
// named .wasm only because that is a binary type every static host serves
// byte for byte; the app reads them as plain bytes.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import * as XLSX from 'xlsx';
import { trimToLatin } from './trimVocabulary.mjs';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(APP, 'dist');
const MODEL_ID = 'paraphrase-multilingual-MiniLM-L12-v2';
const MODEL_DIR = path.join(APP, 'model-files', MODEL_ID);
const MODEL_FILES = ['config.json', 'tokenizer.json', 'tokenizer_config.json', 'special_tokens_map.json', 'onnx/model_quantized.onnx'];
// The Norwegian model (story H7; bench report H10, PR 70; our own browser
// copy, PR 71): NB-SBERT v2 base from the National Library of Norway,
// Apache-2.0, format changed to 8-bit ONNX. SOURCE.txt says so and ships too.
const NB_ID = 'nb-sbert-v2-base';
const NB_DIR = path.join(APP, 'model-files', NB_ID);
const NB_FILES = ['config.json', 'tokenizer.json', 'tokenizer_config.json', 'onnx/model_quantized.onnx'];
const ORT_DIR = path.join(APP, 'node_modules/onnxruntime-web/dist');
// The plain WebAssembly runtime, not the "asyncify" one transformers.js
// picks by default: asyncify is only needed for the GPU, which we do not
// use, and it hangs in Safari before version 26.
const ORT_LOADER = 'ort-wasm-simd-threaded.mjs';
const ORT_BINARY = 'ort-wasm-simd-threaded.wasm';
const TEST_FILE = path.join(APP, '../test-data/studentintervjuer_tverrfaglighet.xlsx');
const TEST_SHEET = 'Svar';
const TEST_OUT = 'test-data/test-interviews.csv';
// The made-up survey in the table layout made for people (a cross-tab).
const TABLE_FILE = path.join(APP, '../test-data/cross-tab/cross-tab-test.xlsx');
const TABLE_OUT = 'test-data/survey-table.xlsx';
const PART_BYTES = 14 * 1024 * 1024;
const DEV = process.argv.includes('--dev');
const OFFLINE = process.argv.includes('--offline');
const PORT = 8000;

// Which build this is: the commit and the day it was built. The app shows it
// and compares it with version.json to tell people when a newer one is live.
function buildVersion() {
  if (DEV) return { number: PACKAGE.version, id: 'dev', date: '' };
  let commit = process.env.GITHUB_SHA ?? '';
  try { commit ||= execSync('git rev-parse HEAD', { cwd: APP }).toString().trim(); } catch { /* not a git checkout */ }
  // Week 6 of the six-week plan: a numbered version (package.json) beside
  // the build, so a thesis can name the version it used.
  const version = { number: PACKAGE.version, id: commit.slice(0, 7) || 'local', date: new Date().toISOString().slice(0, 10) };
  return OFFLINE ? { ...version, offline: true } : version;
}
const PACKAGE = JSON.parse(fs.readFileSync(path.join(APP, 'package.json'), 'utf8'));
const VERSION = buildVersion();

// The browser blocks every connection, image, form and frame to another
// website, so even a fault in the app or a library could not send text
// out. Workers and the model runtime need blob: and WebAssembly; the page's
// inline script and style attributes need 'unsafe-inline'.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self' data: blob:",
  "worker-src 'self' blob:",
  "frame-src 'none'",
  "object-src 'none'",
  "form-action 'none'",
  "base-uri 'self'",
].join('; ');

const LIVE_RELOAD = '<script>new EventSource("/esbuild").addEventListener("change", () => location.reload());</script>';

function copy(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

// Writes bytes in parts named <prefix>-0.wasm, -1.wasm ... and returns the manifest entry.
function splitInto(bytes, prefix) {
  const parts = [];
  for (let start = 0, n = 0; start < bytes.length; start += PART_BYTES, n++) {
    const name = `${prefix}-${n}.wasm`;
    fs.writeFileSync(path.join(DIST, name), bytes.subarray(start, start + PART_BYTES));
    parts.push(name);
  }
  // The fingerprint lets the app tell a kept copy of the model from a newer one.
  const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  return { parts, bytes: bytes.length, sha256 };
}

// The two models people can choose between (Ane, 2026-12-04: a user
// decision). The light one knows only the word pieces written in Latin
// letters: the same results for such text, much less memory and download.
const MODEL_VARIANTS = [
  { manifest: 'model/manifest.json', prefix: 'model/file', modelId: MODEL_ID, files: (f) => f },
  { manifest: 'model/manifest-latin.json', prefix: 'model/latin', modelId: `${MODEL_ID}-latin`, files: latinFiles },
];

function latinFiles(files) {
  const trimmed = trimToLatin({ tokenizer: files['tokenizer.json'], model: files['onnx/model_quantized.onnx'] });
  const config = { ...JSON.parse(files['config.json']), vocab_size: trimmed.kept };
  return { ...files, 'config.json': Buffer.from(JSON.stringify(config, null, 2)), 'tokenizer.json': trimmed.tokenizer, 'onnx/model_quantized.onnx': trimmed.model };
}

function buildModel() {
  if (!fs.existsSync(MODEL_DIR)) throw new Error('Model missing. Run: npm run fetch-model');
  fs.mkdirSync(path.join(DIST, 'model/ort'), { recursive: true });
  const original = Object.fromEntries(MODEL_FILES.map((file) => [file, fs.readFileSync(path.join(MODEL_DIR, file))]));
  const runtime = { ...splitInto(fs.readFileSync(path.join(ORT_DIR, ORT_BINARY)), 'model/runtime'), loader: `model/ort/${ORT_LOADER}` };
  copy(path.join(ORT_DIR, ORT_LOADER), path.join(DIST, 'model/ort', ORT_LOADER));
  for (const variant of MODEL_VARIANTS) {
    const contents = variant.files(original);
    const files = Object.fromEntries(MODEL_FILES.map((file, i) => [file, splitInto(contents[file], `${variant.prefix}${i}`)]));
    const manifest = { modelId: variant.modelId, files, runtime };
    fs.writeFileSync(path.join(DIST, variant.manifest), JSON.stringify(manifest, null, 2));
  }
  buildNorwegianModel(runtime);
}

// Without the Norwegian model's files (a local build that could not fetch
// them) the app simply does not offer it: its manifest is missing.
function buildNorwegianModel(runtime) {
  if (!fs.existsSync(NB_DIR)) {
    console.warn(`${NB_ID} missing, so the build does not offer it. Run: npm run fetch-model`);
    return;
  }
  const files = Object.fromEntries(NB_FILES.map((file, i) => [file, splitInto(fs.readFileSync(path.join(NB_DIR, file)), `model/nb${i}`)]));
  fs.writeFileSync(path.join(DIST, 'model/manifest-nb.json'), JSON.stringify({ modelId: NB_ID, files, runtime }, null, 2));
  copy(path.join(NB_DIR, 'SOURCE.txt'), path.join(DIST, 'model/nb-sbert-v2-base-SOURCE.txt'));
}

// The made-up interviews ship as CSV (the answers sheet only), because
// not every host serves spreadsheet files. The BOM tells readers it is UTF-8.
function writeTestFile() {
  const sheet = XLSX.read(fs.readFileSync(TEST_FILE)).Sheets[TEST_SHEET];
  fs.mkdirSync(path.join(DIST, 'test-data'), { recursive: true });
  fs.writeFileSync(path.join(DIST, TEST_OUT), `\uFEFF${XLSX.utils.sheet_to_csv(sheet)}`);
  copy(TABLE_FILE, path.join(DIST, TABLE_OUT));
}

function buildStatic() {
  for (const weight of [400, 600, 700]) {
    copy(path.join(APP, `node_modules/@fontsource/figtree/files/figtree-latin-${weight}-normal.woff2`), path.join(DIST, `fonts/figtree-${weight}.woff2`));
  }
  writeTestFile();
  // Logo, favicon and app icons, and the manifest that names them for "add to home screen".
  fs.cpSync(path.join(APP, 'public/icons'), path.join(DIST, 'icons'), { recursive: true });
  copy(path.join(APP, 'public/manifest.webmanifest'), path.join(DIST, 'manifest.webmanifest'));
  // Safari's tabs read a classic .ico file more reliably than PNG or SVG icons.
  copy(path.join(APP, 'public/favicon.ico'), path.join(DIST, 'favicon.ico'));
  copy(path.join(APP, 'public/isolation-sw.js'), path.join(DIST, 'isolation-sw.js')); // at the top, so it covers the whole app
  // Where the data goes, for students, supervisors and data protection officers.
  copy(path.join(APP, 'public/data-flow.html'), path.join(DIST, 'data-flow.html'));
  copy(path.join(APP, 'public/version.html'), path.join(DIST, 'version.html')); // week 6: what version 1.0 does
  // Design round 63: the word-form dictionary (Norsk ordbank, CC-BY 4.0).
  fs.cpSync(path.join(APP, 'public/lexicon'), path.join(DIST, 'lexicon'), { recursive: true });
  const page = fs.readFileSync(path.join(APP, 'public/index.html'), 'utf8');
  // page.html is the bare page for hosts that add their own document frame.
  fs.writeFileSync(path.join(DIST, 'page.html'), page);
  const head = `<!doctype html>\n<html lang="en">\n<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${CONTENT_SECURITY_POLICY}">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n`;
  fs.writeFileSync(path.join(DIST, 'index.html'), head + page + (DEV ? LIVE_RELOAD : ''));
  // Round 16 cause B4: a page that times similar answers on this computer.
  fs.writeFileSync(path.join(DIST, 'measure.html'), head + fs.readFileSync(path.join(APP, 'public/measure.html'), 'utf8'));
}

const bundleOptions = {
  entryPoints: {
    app: path.join(APP, 'src/main.js'),
    'model-worker': path.join(APP, 'src/embed/modelWorker.js'),
    'map-worker': path.join(APP, 'src/map/mapWorker.js'),
    measure: path.join(APP, 'src/measure.js'),
    'app-styles': path.join(APP, 'src/styles.css'),
  },
  outdir: DIST,
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: !DEV,
  sourcemap: DEV,
  external: ['fonts/*'],
  define: { __BUILD__: JSON.stringify(VERSION) },
  logLevel: 'info',
  plugins: [{
    // esbuild names the CSS output after its entry; the page expects app.css.
    name: 'rename-css',
    setup(build) {
      build.onEnd(() => {
        const from = path.join(DIST, 'app-styles.css');
        if (fs.existsSync(from)) fs.renameSync(from, path.join(DIST, 'app.css'));
      });
    },
  }],
};

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
buildModel();
buildStatic();

if (DEV) {
  const context = await esbuild.context(bundleOptions);
  await context.watch();
  await context.serve({ servedir: DIST, port: PORT, host: '127.0.0.1' });
  console.log(`temakart is running at http://localhost:${PORT}/ (reloads when you save a file)`);
} else {
  await esbuild.build(bundleOptions);
  hashAssetNames();
  fs.writeFileSync(path.join(DIST, 'version.json'), JSON.stringify(VERSION));
}

function withHashedName(name) {
  const hash = crypto.createHash('sha256').update(fs.readFileSync(path.join(DIST, name))).digest('hex').slice(0, 10);
  const hashed = name.replace('.', `.${hash}.`);
  fs.renameSync(path.join(DIST, name), path.join(DIST, hashed));
  return hashed;
}

// The two workers, app.js and app.css get their content's fingerprint in
// the name, and the files that load them point at those names, so a browser
// never mixes an old cached file with a new page. The workers go first,
// because app.js names them.
function hashAssetNames() {
  const appJs = path.join(DIST, 'app.js');
  const measureJs = path.join(DIST, 'measure.js'); // round 16 B4: loads the model worker too
  let code = fs.readFileSync(appJs, 'utf8');
  let measure = fs.readFileSync(measureJs, 'utf8');
  for (const name of ['model-worker.js', 'map-worker.js']) {
    const worker = withHashedName(name);
    if (!code.includes(`"${name}"`)) throw new Error(`app.js no longer names "${name}"; update hashAssetNames`);
    code = code.replaceAll(`"${name}"`, `"${worker}"`);
    measure = measure.replaceAll(`"${name}"`, `"${worker}"`);
  }
  fs.writeFileSync(appJs, code);
  fs.writeFileSync(measureJs, measure);
  const renames = ['app.js', 'app.css', 'measure.js'].map((name) => [name, withHashedName(name)]);
  for (const page of ['index.html', 'page.html', 'measure.html']) {
    const file = path.join(DIST, page);
    let html = fs.readFileSync(file, 'utf8');
    for (const [from, to] of renames) html = html.replace(`"${from}"`, `"${to}"`);
    fs.writeFileSync(file, html);
  }
}
