// Builds the static site into dist/. Everything the app needs is copied in,
// so the browser never has to ask another website for anything.
//
//   node scripts/build.mjs        build once
//   node scripts/build.mjs --dev  build, watch src/, serve on http://localhost:8000
//                                 and reload the page when a file changes
//
// Large files (the model, its tokenizer and the WebAssembly runtime) are cut
// into parts of at most PART_BYTES, because some hosts limit file size.
// The app joins them again in memory (src/embed/chunkedFile.js). Parts are
// named .wasm only because that is a binary type every static host serves
// byte for byte; the app reads them as plain bytes.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import * as XLSX from 'xlsx';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(APP, 'dist');
const MODEL_ID = 'paraphrase-multilingual-MiniLM-L12-v2';
const MODEL_DIR = path.join(APP, 'model-files', MODEL_ID);
const MODEL_FILES = ['config.json', 'tokenizer.json', 'tokenizer_config.json', 'special_tokens_map.json', 'onnx/model_quantized.onnx'];
const ORT_DIR = path.join(APP, 'node_modules/onnxruntime-web/dist');
// The plain WebAssembly runtime, not the "asyncify" one transformers.js
// picks by default: asyncify is only needed for the GPU, which we do not
// use, and it hangs in Safari before version 26.
const ORT_LOADER = 'ort-wasm-simd-threaded.mjs';
const ORT_BINARY = 'ort-wasm-simd-threaded.wasm';
const TEST_FILE = path.join(APP, '../test-data/studentintervjuer_tverrfaglighet.xlsx');
const TEST_SHEET = 'Svar';
const TEST_OUT = 'test-data/test-interviews.csv';
const PART_BYTES = 14 * 1024 * 1024;
const DEV = process.argv.includes('--dev');
const PORT = 8000;

const LIVE_RELOAD = '<script>new EventSource("/esbuild").addEventListener("change", () => location.reload());</script>';

function copy(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

// Writes file in parts named <prefix>-0.wasm, -1.wasm ... and returns the manifest entry.
function splitInto(file, prefix) {
  const bytes = fs.readFileSync(file);
  const parts = [];
  for (let start = 0, n = 0; start < bytes.length; start += PART_BYTES, n++) {
    const name = `${prefix}-${n}.wasm`;
    fs.writeFileSync(path.join(DIST, name), bytes.subarray(start, start + PART_BYTES));
    parts.push(name);
  }
  return { parts, bytes: bytes.length };
}

function buildModel() {
  if (!fs.existsSync(MODEL_DIR)) throw new Error('Model missing. Run: npm run fetch-model');
  fs.mkdirSync(path.join(DIST, 'model/ort'), { recursive: true });
  const files = Object.fromEntries(MODEL_FILES.map((file, i) => [file, splitInto(path.join(MODEL_DIR, file), `model/file${i}`)]));
  const runtime = splitInto(path.join(ORT_DIR, ORT_BINARY), 'model/runtime');
  copy(path.join(ORT_DIR, ORT_LOADER), path.join(DIST, 'model/ort', ORT_LOADER));
  const manifest = { modelId: MODEL_ID, files, runtime: { ...runtime, loader: `model/ort/${ORT_LOADER}` } };
  fs.writeFileSync(path.join(DIST, 'model/manifest.json'), JSON.stringify(manifest, null, 2));
}

// The made-up interviews ship as CSV (the answers sheet only), because
// not every host serves spreadsheet files. The BOM tells readers it is UTF-8.
function writeTestFile() {
  const sheet = XLSX.read(fs.readFileSync(TEST_FILE)).Sheets[TEST_SHEET];
  fs.mkdirSync(path.join(DIST, 'test-data'), { recursive: true });
  fs.writeFileSync(path.join(DIST, TEST_OUT), `\uFEFF${XLSX.utils.sheet_to_csv(sheet)}`);
}

function buildStatic() {
  for (const weight of [400, 600, 700]) {
    copy(path.join(APP, `node_modules/@fontsource/figtree/files/figtree-latin-${weight}-normal.woff2`), path.join(DIST, `fonts/figtree-${weight}.woff2`));
  }
  writeTestFile();
  const page = fs.readFileSync(path.join(APP, 'public/index.html'), 'utf8');
  // page.html is the bare page for hosts that add their own document frame.
  fs.writeFileSync(path.join(DIST, 'page.html'), page);
  const head = '<!doctype html>\n<html lang="en">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n';
  fs.writeFileSync(path.join(DIST, 'index.html'), head + page + (DEV ? LIVE_RELOAD : ''));
}

const bundleOptions = {
  entryPoints: {
    app: path.join(APP, 'src/main.js'),
    'model-worker': path.join(APP, 'src/embed/modelWorker.js'),
    'app-styles': path.join(APP, 'src/styles.css'),
  },
  outdir: DIST,
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: !DEV,
  sourcemap: DEV,
  external: ['fonts/*'],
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
}
