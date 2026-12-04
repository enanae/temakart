// Runs the embedding model. This file runs inside a background worker (see
// modelWorker.js), so the page stays responsive while the model starts and
// reads. The model and the runtime are files that ship with the app; remote
// model hubs are switched off, so the model can only come from here, and
// the text never leaves the computer.
import { env, AutoModel, AutoTokenizer, FeatureExtractionPipeline } from '@huggingface/transformers';
import { fetchPieces, streamOnce, joinOnce } from './chunkedFile.js';
import { modelPartGetter } from './modelStore.js';

const BATCH_SIZE = 4; // measured: 4 reads ~20% faster than 16 (less padding), 1 is slower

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

// base: the app's address, so every file comes from the app's own host.
function configure(base, pieces, sizes, runtime, runtimeLoader) {
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  env.localModelPath = new URL('model/', base).pathname;
  env.useBrowserCache = false;
  env.useCustomCache = true;
  env.customCache = new PreloadedFiles(pieces, sizes);
  const wasm = env.backends.onnx.wasm;
  // Name the runtime's loader exactly, and hand over its binary ourselves.
  // transformers.js would otherwise choose a runtime by browser and fetch
  // it. We use the plain runtime, not "asyncify", which hangs in Safari < 26.
  env.useWasmCache = false;
  wasm.wasmPaths = { mjs: new URL(runtimeLoader, base).href };
  wasm.wasmBinary = runtime;
  wasm.numThreads = 1; // several threads need special server headers we cannot set
  wasm.proxy = false; // we are already in a worker
}

// Once the model runs, the downloaded bytes are no longer needed.
function releaseDownloads() {
  env.customCache = null;
  env.useCustomCache = false;
  env.backends.onnx.wasm.wasmBinary = undefined;
}

// Gets every file listed in the manifest, part by part, one file at a
// time, from the kept copy when there is one. Returns { [file name]: pieces }.
async function fetchAll(base, manifest, entries, onBytes) {
  const getPart = await modelPartGetter(manifest);
  const pieces = {};
  for (const [name, entry] of Object.entries(entries)) {
    const located = { ...entry, parts: entry.parts.map((part) => new URL(part, base).href) };
    pieces[name] = await fetchPieces(located, onBytes, getPart);
  }
  return pieces;
}

// manifestPath: which model to load (see modelChoice.js), relative to base.
// onProgress(receivedBytes, totalBytes) while the model downloads, then
// onStarting() once the files are here and the runtime starts the model.
// Returns { extractor, bytes }.
export async function loadModel(base, manifestPath, onProgress = () => {}, onStarting = () => {}) {
  const manifest = await (await fetch(new URL(manifestPath, base))).json();
  const entries = { ...manifest.files, runtime: manifest.runtime };
  const total = Object.values(entries).reduce((sum, e) => sum + e.bytes, 0);
  let received = 0;
  const pieces = await fetchAll(base, manifest, entries, (n) => { received += n; onProgress(received, total); });
  const runtime = joinOnce(pieces.runtime, manifest.runtime.bytes);
  delete pieces.runtime;
  const sizes = Object.fromEntries(Object.entries(manifest.files).map(([name, e]) => [name, e.bytes]));
  configure(base, pieces, sizes, runtime, manifest.runtime.loader);
  onStarting();
  try {
    // The model first, then the word list, not both at once as
    // transformers.js would: the copies of the model made while it starts
    // can then be cleared before the word list takes its room.
    const network = await AutoModel.from_pretrained(manifest.modelId, { dtype: 'q8', device: 'wasm' });
    const tokenizer = await AutoTokenizer.from_pretrained(manifest.modelId);
    const extractor = new FeatureExtractionPipeline({ task: 'feature-extraction', model: network, tokenizer });
    return { extractor, bytes: total };
  } finally {
    releaseDownloads();
  }
}

// Lets other messages (such as a newer read) in between batches.
const breathe = () => new Promise((resolve) => setTimeout(resolve, 0));

// Reads texts in batches of similar length (less padding). After each
// batch, onBatch(indexes, vectors) gets the batch's original indexes and
// one normalised vector per text. Stops early when stillWanted() is false.
export async function embedTexts(model, texts, onBatch, stillWanted = () => true) {
  const order = texts.map((_, i) => i).sort((a, b) => texts[a].length - texts[b].length);
  for (let start = 0; start < order.length && stillWanted(); start += BATCH_SIZE) {
    await breathe();
    const batch = order.slice(start, start + BATCH_SIZE);
    const output = await model.extractor(batch.map((i) => texts[i]), { pooling: 'mean', normalize: true });
    onBatch(batch, output.tolist().map((row) => Float32Array.from(row)));
  }
}
