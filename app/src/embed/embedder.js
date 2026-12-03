// Runs the language model inside the browser. The model and the runtime are
// files that ship with the app; remote model hubs are switched off, so the
// model can only come from here, and the text never leaves the page.
import { env, pipeline } from '@huggingface/transformers';
import { fetchChunked } from './chunkedFile.js';

const MANIFEST = 'model/manifest.json';
const BATCH_SIZE = 16;

// Hands transformers.js the model bytes we already joined, by file name.
class PreloadedFiles {
  constructor(files) { this.files = files; }

  async match(request) {
    const url = typeof request === 'string' ? request : request.url;
    const name = Object.keys(this.files).find((file) => url.endsWith(`/${file}`));
    return name ? new Response(this.files[name]) : undefined;
  }

  async put() {}
}

function configure(files) {
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  env.localModelPath = new URL('model/', document.baseURI).pathname;
  env.useBrowserCache = false;
  env.useCustomCache = true;
  env.customCache = new PreloadedFiles(files);
  const wasm = env.backends.onnx.wasm;
  wasm.wasmPaths = new URL('model/ort/', document.baseURI).href;
  wasm.wasmBinary = files.runtime;
  wasm.numThreads = 1; // several threads need special server headers we cannot set
  wasm.proxy = false;
}

// Downloads every model file listed in the manifest, part by part.
// Returns { [file name]: bytes }.
async function fetchAll(entries, onBytes) {
  const names = Object.keys(entries);
  const buffers = await Promise.all(names.map((name) => fetchChunked(entries[name], onBytes)));
  return Object.fromEntries(names.map((name, i) => [name, buffers[i]]));
}

// onProgress(receivedBytes, totalBytes) while the model downloads.
export async function loadModel(onProgress = () => {}) {
  const manifest = await (await fetch(MANIFEST)).json();
  const entries = { ...manifest.files, runtime: manifest.runtime };
  const total = Object.values(entries).reduce((sum, e) => sum + e.bytes, 0);
  let received = 0;
  const files = await fetchAll(entries, (n) => { received += n; onProgress(received, total); });
  configure(files);
  const extractor = await pipeline('feature-extraction', manifest.modelId, { dtype: 'q8', device: 'wasm' });
  return { extractor, bytes: total };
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
