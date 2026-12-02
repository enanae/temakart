// Runs an embedding model inside the browser with transformers.js and
// ONNX Runtime Web. Everything is loaded from our own server: remote model
// hubs and CDNs are switched off, so no file request can leave the machine.
import { env, pipeline } from '@huggingface/transformers';
import { MODELS } from './models.js';

const BATCH_SIZE = 16;

export function configureLocalOnly({ threads }) {
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  // A path, not a full URL: transformers.js treats full URLs as remote files.
  env.localModelPath = new URL('models/', document.baseURI).pathname;
  env.backends.onnx.wasm.wasmPaths = new URL('ort/', document.baseURI).href;
  env.backends.onnx.wasm.numThreads = threads;
}

export async function loadModel(modelId) {
  const config = MODELS[modelId];
  if (!config) throw new Error(`Unknown model: ${modelId}`);
  const started = performance.now();
  const extractor = await pipeline('feature-extraction', modelId, { dtype: 'q8', device: 'wasm' });
  return { modelId, config, extractor, loadMs: performance.now() - started };
}

export function countTokens(model, texts) {
  return texts.map((t) => model.extractor.tokenizer.encode(model.config.unitPrefix + t).length);
}

// Embeds texts in batches of similar length, so little time is spent on
// padding. Returns vectors in the original order.
export async function embedTexts(model, texts, { prefix, onProgress = () => {} }) {
  const order = texts.map((t, i) => i).sort((a, b) => texts[a].length - texts[b].length);
  const vectors = new Array(texts.length);
  for (let start = 0; start < order.length; start += BATCH_SIZE) {
    const batch = order.slice(start, start + BATCH_SIZE);
    const output = await model.extractor(
      batch.map((i) => prefix + texts[i]),
      { pooling: 'mean', normalize: true },
    );
    const rows = output.tolist();
    batch.forEach((originalIndex, k) => { vectors[originalIndex] = rows[k]; });
    onProgress(Math.min(start + BATCH_SIZE, order.length), order.length);
  }
  return vectors;
}
