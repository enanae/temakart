// Runs the language model inside the browser. The model and the runtime are
// files that ship with the app; remote model hubs are switched off, so the
// model can only come from here, and the text never leaves the page.
import { env, pipeline } from '@huggingface/transformers';
import { fetchPieces, streamOnce, joinOnce } from './chunkedFile.js';

const MANIFEST = 'model/manifest.json';
const BATCH_SIZE = 16;

// Hands transformers.js the model files we already downloaded, by file
// name. The model weights are big, so they are handed out once, as a
// stream, and then forgotten: only transformers.js keeps a copy. Small
// files (configs, tokenizer) may be asked for more than once, so they stay.
const HAND_OUT_ONCE = 'onnx/model_quantized.onnx';

class PreloadedFiles {
  constructor(pieces, sizes) {
    this.weights = pieces[HAND_OUT_ONCE];
    this.small = Object.fromEntries(Object.entries(pieces)
      .filter(([name]) => name !== HAND_OUT_ONCE)
      .map(([name, list]) => [name, joinOnce(list, sizes[name])]));
  }

  async match(request) {
    const url = typeof request === 'string' ? request : request.url;
    if (url.endsWith(`/${HAND_OUT_ONCE}`) && this.weights) {
      const stream = streamOnce(this.weights);
      this.weights = null;
      return new Response(stream);
    }
    const name = Object.keys(this.small).find((file) => url.endsWith(`/${file}`));
    return name ? new Response(this.small[name]) : undefined;
  }

  async put() {}
}

function configure(pieces, sizes, runtime, runtimeLoader) {
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  env.localModelPath = new URL('model/', document.baseURI).pathname;
  env.useBrowserCache = false;
  env.useCustomCache = true;
  env.customCache = new PreloadedFiles(pieces, sizes);
  const wasm = env.backends.onnx.wasm;
  // Name the runtime's loader exactly, and hand over its binary ourselves.
  // transformers.js would otherwise choose a runtime by browser and fetch it.
  env.useWasmCache = false;
  wasm.wasmPaths = { mjs: new URL(runtimeLoader, document.baseURI).href };
  wasm.wasmBinary = runtime;
  wasm.numThreads = 1; // several threads need special server headers we cannot set
  wasm.proxy = false;
}

// Once the model runs, the downloaded bytes are no longer needed.
function releaseDownloads() {
  env.customCache = null;
  env.useCustomCache = false;
  env.backends.onnx.wasm.wasmBinary = undefined;
}

// Downloads every file listed in the manifest, part by part, one file at a
// time. Returns { [file name]: pieces }.
async function fetchAll(entries, onBytes) {
  const pieces = {};
  for (const [name, entry] of Object.entries(entries)) pieces[name] = await fetchPieces(entry, onBytes);
  return pieces;
}

// onProgress(receivedBytes, totalBytes) while the model downloads, then
// onStarting() once the files are here and the runtime starts the model.
export async function loadModel(onProgress = () => {}, onStarting = () => {}) {
  const manifest = await (await fetch(MANIFEST)).json();
  const entries = { ...manifest.files, runtime: manifest.runtime };
  const total = Object.values(entries).reduce((sum, e) => sum + e.bytes, 0);
  let received = 0;
  const pieces = await fetchAll(entries, (n) => { received += n; onProgress(received, total); });
  const runtime = joinOnce(pieces.runtime, manifest.runtime.bytes);
  delete pieces.runtime;
  const sizes = Object.fromEntries(Object.entries(manifest.files).map(([name, e]) => [name, e.bytes]));
  configure(pieces, sizes, runtime, manifest.runtime.loader);
  onStarting();
  try {
    const extractor = await pipeline('feature-extraction', manifest.modelId, { dtype: 'q8', device: 'wasm' });
    return { extractor, bytes: total };
  } finally {
    releaseDownloads();
  }
}

// Embeds texts in batches of similar length (less padding), and returns
// the vectors in the original order. onProgress(done, total).
export async function embedTexts(model, texts, onProgress = () => {}) {
  const order = texts.map((_, i) => i).sort((a, b) => texts[a].length - texts[b].length);
  const vectors = new Array(texts.length);
  for (let start = 0; start < order.length; start += BATCH_SIZE) {
    const batch = order.slice(start, start + BATCH_SIZE);
    const output = await model.extractor(batch.map((i) => texts[i]), { pooling: 'mean', normalize: true });
    const rows = output.tolist();
    batch.forEach((original, k) => { vectors[original] = Float32Array.from(rows[k]); });
    onProgress(Math.min(start + BATCH_SIZE, order.length), order.length, batch);
  }
  return vectors;
}
