// The in-browser model bench. Loads one sentence embedding model with
// transformers.js, embeds the synthetic units, and scores them with
// metrics.js. It also measures load time, embedding speed and memory.
//
// Run one model per fresh page, so memory numbers belong to that model:
// WebAssembly memory grows but never shrinks.
//
//   const b = await import(BENCH_URL);
//   b.start({ model: 'minilm-q8', dataUrl, transformersUrl });
//   window.__bench  -> { status, step, result, error }

import { MODELS } from './models.js';
import { scoreKind, probeScores, probeTexts } from './metrics.js';

const BATCH_SIZE = 16;
const MAX_TOKENS = 512;
const KINDS = ['paragraph', 'answer', 'sentence'];

// Lets the page breathe between batches, so it can answer while the bench
// runs. A message channel is used instead of setTimeout, because browsers
// slow timers down in hidden tabs and that would distort the timings.
const breathe = () => new Promise((resolve) => {
  const channel = new MessageChannel();
  channel.port1.onmessage = () => resolve();
  channel.port2.postMessage(null);
});

// --- Memory: WebAssembly heaps plus the JavaScript heap -------------------
const memories = new Set();
function watchWebAssembly() {
  if (WebAssembly.__benchWatched) return;
  WebAssembly.__benchWatched = true;
  const keepMemories = (values) => values.forEach((e) => { if (e instanceof WebAssembly.Memory) memories.add(e); });
  const remember = (instance, imports) => {
    if (instance?.exports) keepMemories(Object.values(instance.exports));
    Object.values(imports ?? {}).forEach((module) => keepMemories(Object.values(module ?? {})));
  };
  for (const name of ['instantiate', 'instantiateStreaming']) {
    const original = WebAssembly[name];
    WebAssembly[name] = function watched(...args) {
      return original.apply(WebAssembly, args).then((result) => {
        remember(result.instance ?? result, args[1]);
        return result;
      });
    };
  }
}
const MB = 1024 * 1024;
const wasmMB = () => [...memories].reduce((s, m) => s + m.buffer.byteLength, 0) / MB;
const jsHeapMB = () => (performance.memory ? performance.memory.usedJSHeapSize / MB : NaN);
const peak = { wasm: 0, js: 0, total: 0 };
function sampleMemory() {
  const w = wasmMB();
  const j = jsHeapMB();
  peak.wasm = Math.max(peak.wasm, w);
  peak.js = Math.max(peak.js, j);
  peak.total = Math.max(peak.total, w + j);
}

// --- Embedding ------------------------------------------------------------
function pool(output, mask, pooling) {
  if (pooling === 'sentence_embedding') {
    const t = output.sentence_embedding;
    const [b, h] = t.dims;
    return Array.from({ length: b }, (_, i) => t.data.slice(i * h, (i + 1) * h));
  }
  const t = output.last_hidden_state;
  const [b, len, h] = t.dims;
  const rows = [];
  for (let i = 0; i < b; i += 1) {
    const v = new Float32Array(h);
    if (pooling === 'cls') {
      v.set(t.data.subarray(i * len * h, i * len * h + h));
    } else {
      let n = 0;
      for (let p = 0; p < len; p += 1) {
        if (Number(mask.data[i * len + p]) === 0) continue;
        n += 1;
        const offset = (i * len + p) * h;
        for (let d = 0; d < h; d += 1) v[d] += t.data[offset + d];
      }
      for (let d = 0; d < h; d += 1) v[d] /= n;
    }
    rows.push(v);
  }
  return rows;
}

function normalise(v) {
  let s = 0;
  for (let d = 0; d < v.length; d += 1) s += v[d] * v[d];
  const n = Math.sqrt(s) || 1;
  return v.map((x) => x / n);
}

async function embed(model, texts, onBatch) {
  const order = texts.map((_, i) => i).sort((a, b) => texts[a].length - texts[b].length);
  const vectors = new Array(texts.length);
  let tokens = 0;
  for (let start = 0; start < order.length; start += BATCH_SIZE) {
    const batch = order.slice(start, start + BATCH_SIZE);
    const inputs = model.tokenizer(batch.map((i) => model.prefix + texts[i]),
      { padding: true, truncation: true, max_length: model.maxTokens });
    tokens += inputs.attention_mask.data.reduce((s, x) => s + Number(x), 0);
    const output = await model.net(inputs);
    pool(output, inputs.attention_mask, model.pooling).forEach((v, k) => { vectors[batch[k]] = normalise(v); });
    Object.values(output).forEach((t) => t.dispose?.());
    sampleMemory();
    await breathe();
    onBatch(Math.min(start + BATCH_SIZE, order.length), order.length);
  }
  return { vectors, tokens };
}

// remoteHost and wasmPaths are only for the speed check in the cloud
// sandbox, which serves the same files from its own disk.
async function loadModel(transformers, config, { remoteHost, wasmPaths } = {}) {
  const { AutoTokenizer, AutoModel, env } = transformers;
  env.allowLocalModels = false;
  env.backends.onnx.wasm.numThreads = 1;
  if (remoteHost) env.remoteHost = remoteHost;
  if (wasmPaths) env.backends.onnx.wasm.wasmPaths = wasmPaths;
  const options = { dtype: config.dtype, device: 'wasm' };
  if (config.modelFile) options.model_file_name = config.modelFile;
  if (config.externalData) options.use_external_data_format = true;
  const started = performance.now();
  const tokenizer = await AutoTokenizer.from_pretrained(config.repo);
  const net = await AutoModel.from_pretrained(config.repo, options);
  const loadMs = performance.now() - started;
  return {
    tokenizer, net, loadMs, pooling: config.pooling, prefix: config.prefix ?? '',
    maxTokens: Math.min(tokenizer.model_max_length ?? MAX_TOKENS, MAX_TOKENS),
  };
}

async function runBench({ model: key, dataUrl, transformersUrl, kinds = KINDS, loadOnly = false, speedUnits = 0, extraTexts = null, remoteHost, wasmPaths }) {
  const state = window.__bench;
  const config = MODELS[key];
  if (!config) throw new Error(`Unknown model ${key}`);
  watchWebAssembly();
  const timer = setInterval(sampleMemory, 250);
  try {
    state.step = 'loading transformers.js';
    const transformers = await import(transformersUrl);
    const baselineMB = { wasm: wasmMB(), js: jsHeapMB() };
    state.step = 'loading model';
    const model = await loadModel(transformers, config, { remoteHost, wasmPaths });
    sampleMemory();
    const result = {
      model: key, label: config.label, repo: config.repo, dtype: config.dtype, downloadMB: config.downloadMB,
      loadMs: model.loadMs, maxTokens: model.maxTokens, baselineMB,
      afterLoadMB: { wasm: wasmMB(), js: jsHeapMB() },
      userAgent: navigator.userAgent, cores: navigator.hardwareConcurrency,
      paneVisible: document.visibilityState,
    };
    if (loadOnly) return result;
    if (speedUnits) {
      // Speed only: the same first paragraphs for every model, no scoring.
      const data = await (await fetch(dataUrl)).json();
      const texts = data.kinds.paragraph.texts.slice(0, speedUnits);
      const started = performance.now();
      const { tokens } = await embed(model, texts, (done, total) => { state.step = `speed ${done}/${total}`; });
      const embedMs = performance.now() - started;
      return { ...result, speed: { units: texts.length, tokens, embedMs, unitsPerSecond: texts.length / (embedMs / 1000) },
        paneVisibleAtEnd: document.visibilityState };
    }
    state.step = 'loading data';
    const data = await (await fetch(dataUrl)).json();
    const queryVectors = (await embed({ ...model, prefix: config.queryPrefix ?? model.prefix },
      data.queries.map((q) => q.text), () => {})).vectors;
    result.probes = probeScores(data.probes, (await embed(model, probeTexts(data.probes), () => {})).vectors);
    if (extraTexts) {
      // Vectors for given texts, so a check can compare them with the original model.
      const { vectors } = await embed(model, extraTexts, () => {});
      result.extraVectors = vectors.map((v) => Array.from(v, (x) => Math.round(x * 1e6) / 1e6));
    }
    result.kinds = {};
    for (const kind of kinds) {
      const units = data.kinds[kind];
      const started = performance.now();
      const { vectors, tokens } = await embed(model, units.texts, (done, total) => { state.step = `embedding ${kind} ${done}/${total}`; });
      const embedMs = performance.now() - started;
      state.step = `scoring ${kind}`;
      await breathe();
      result.kinds[kind] = { embedMs, tokens, unitsPerSecond: units.texts.length / (embedMs / 1000),
        ...scoreKind(units, vectors, data.queries, queryVectors, data.themeCodes) };
    }
    sampleMemory();
    result.peakMB = { ...peak };
    result.paneVisibleAtEnd = document.visibilityState;
    return result;
  } finally {
    clearInterval(timer);
  }
}

export function start(options) {
  window.__bench = { status: 'running', step: 'starting', started: Date.now() };
  runBench(options)
    .then((result) => Object.assign(window.__bench, { status: 'done', result, seconds: (Date.now() - window.__bench.started) / 1000 }))
    .catch((error) => Object.assign(window.__bench, { status: 'failed', error: String(error?.stack ?? error) }));
  return 'started';
}
